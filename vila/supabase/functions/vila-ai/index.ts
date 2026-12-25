// Edge Function: vila-ai — Copiloto de Inteligência Coletiva da VILA
// Responsabilidade: responder perguntas de cidadãos sobre territórios,
// comunidades, projetos e parceiros usando RAG estrito sobre o banco,
// com guarda-rails de domínio (não responde coisas fora da VILA).
// Persistência: tabela ai_conversation (mensagens JSONB com fontes[]).
//
// Deploy: supabase functions deploy vila-ai
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, LLM_API_KEY

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type ChatMessage = { role: "user" | "assistant" | "system"; content: string };
export interface AiRequest {
  /** id do perfil autenticado (via Authorization: Bearer do Supabase) */
  conversationId?: string;
  mensagens: ChatMessage[];
}

const SYSTEM_PROMPT = `
És o copiloto da plataforma VILA GLOBO, em português.
Responde APENAS sobre territórios, comunidades, projetos, eventos,
parceiros e oportunidades cobertos pelos dados da plataforma.
Sempre que responder, cita as fontes (ids das entidades usadas).
Se os dados não cobrir a pergunta, diga com franqueza:
"Ainda não tenho dados suficientes para essa região ou tema."
`;

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("método não permitido", { status: 405 });
  }
  try {
    const { conversationId, mensagens } = await req.json() as AiRequest;
    if (!mensagens?.length) {
      return new Response("mensagens é obrigatório", { status: 422 });
    }

    // 1. Cliente com service role (só dentro da edge function)
    const db = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // 2. Verifica o utilizador via token do pedido
    const token = req.headers.get("Authorization")?.replace("Bearer ", "");
    const { data: user } = await db.auth.getUser(token ?? "");
    if (!user?.user) return new Response("não autenticado", { status: 401 });

    // 3. RAG: último pedido do utilizador → candidatos do banco
    const ultimaPergunta = [...mensagens].reverse().find((m) => m.role === "user")!.content;
    const { data: comunidades } = await db
      .from("community")
      .select("id, nome, tema, pais_id")
      .eq("estado", "publicado")
      .textSearch("nome", extrair_token_busca(ultimaPergunta))
      .limit(5);
    // TODO(fase 5): expandir busca para project, event, partner, news_article

    const contexto = JSON.stringify({ comunidades });
    const resposta = await chama_llm(mensagens, contexto); // LLM_API_KEY (stage 5)

    // 4. Persistência da conversa
    const { error } = await db
      .from("ai_conversation")
      .upsert({
        id: conversationId,
        perfil_id: user.user.id,
        mensagens: [...mensagens, { role: "assistant", content: resposta, fontes: comunidades?.map((c) => c.id) ?? [] }],
      });
    if (error) throw error;

    return Response.json({ resposta, fontes: comunidades ?? [] });
  } catch (e) {
    console.error("vila-ai:", e);
    return new Response("erro interno", { status: 500 });
  }
});

function extrair_token_busca(pergunta: string): string {
  // TODO(fase 5): normalizar, remover stopwords pt, extrair nome de território/tema
  return pergunta.split(/\s+/)[0] ?? "mundo";
}

async function chama_llm(mensagens: ChatMessage[], contexto: string): Promise<string> {
  // TODO(fase 5): ligar ao provider escolhido (Gemini/OpenAI) com LLM_API_KEY;
  // incluir SYSTEM_PROMPT + contexto (JSON das entidades recuperadas)
  return `Resposta prototípica (fase 5 não implementada). Contexto recuperado: ${contexto.slice(0, 400)}…`;
}
