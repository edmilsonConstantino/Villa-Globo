# 03 · Roadmap de Implementação — VILA GLOBO

Fases sequenciais com dependências e critérios de aceitação. Cada fase entrega um sistema útil — nunca uma metade inutilizável.

## Fase 0 · Fundação (infra-estrutura mínima)

| Tarefa | Descrição | Feito quando… |
|---|---|---|
| 0.1 Provisionar Supabase | Projecto + variáveis de ambiente | `NEXT_PUBLIC_SUPABASE_URL/ANON_KEY` definidas no `.env` |
| 0.2 Migração inicial | correr `supabase/schema/0001_schema_inicial.sql` | Tabelas + RLS criadas |
| 0.3 Scaffold Next.js | `vila/sistema/` compila (`npm run dev`) | Home renderiza com layout público |
| 0.4 Migrar router | hash-strings de `App.tsx` → App Router (rotas reais) | Navegação por URL funciona com refresh |

## Fase 1 · Autenticação real (substituir demo)

**Depende de:** Fase 0

- Substituir `DemoUserSwitcher`/`AuthModal` por Supabase Auth (email+OAuth)
- `profiles` sincronizada via trigger no `auth.users`
- Papéis: `cidadao` (default), `moderador_comunidade`, `parceiro`, `gestor`
- Guarda no middleware: rotas `(painel)/*` exigem papel `gestor`

✅ **Critério:** criar conta → completar perfil → entrar como cidadão; admin vê painel, cidadão é bloqueado com `AdminRestrictedAccessView` real.

## Fase 2 · Dados territoriais e mapa (coração do produto)

**Depende de:** Fase 1

- 2.1 Importar topojson `world-atlas` → tabela `territory` (tipo `pais`) via script seed
- 2.2 `lib/mapa/` converte geometria para SVG com cores por continente do blueprint
- 2.3 Substituir `countriesData.ts` por queries (projetos/comunidades/cidadãos com `COUNT`)
- 2.4 Popup de país do blueprint (bandeira, status, [Explorar País])

✅ **Critério:** clicar num país real mostra dados do banco; mockups "UI VILA INÍCIO" e "UI EXPLORAR O MUNDO" reproduzidos com dados vivos.

## Fase 3 · Comunidade e Impacto (CRUD colaborativo)

**Depende de:** Fase 2

- CRUD de comunidades com mediação (criada → pendente → publicada pelo moderador)
- Participação real (entrar/sair), feed de atividades por comunidade
- Projetos + indicadores de impacto por território/tema, gráficos Recharts
- Consultas públicas (`inquiry`) com votação

✅ **Critério:** cidadão cria comunidade e projeto; gestor aprova; indicadores aparecem no dashboard de impacto.

## Fase 4 · Conteúdo editorial e parceiros

**Depende de:** Fase 3

- Mundo em Movimento: artigos com território associado, agendamento de publicação
- Eventos globais com inscrição + calendário
- Parceiros + alianças + projetos co-financiados

✅ **Critério:** mockups "UI EVENTOS GLOBAIS" e "UI PARCEIROS GLOBAIS" vivos.

## Fase 5 · VILA AI (copiloto)

**Depende de:** Fase 3 (precisa de dados sobre projetos/comunidades)

- Edge Function `vila-ai`: RAG sobre territórios/projetos/comunidades + provider LLM à escolha
- Guarda-rails: só responde sobre o domínio da VILA, cita as fontes (ids dos projetos/comunidades)
- Persistência de conversas em `ai_conversation`

✅ **Critério:** perguntar "o que posso fazer na minha região?" devolve sugestões reais com links.

## Fase 6 · Painel de Gestão completo (12 módulos)

**Depende de:** Fases 2–4

- Substituir o nativo `PainelGestaoPlaceholderView` por gestões reais um a um:
  visão geral (KPIs) → territórios → utilizadores e comunidades → projetos →
  consultas → eventos → parceiros → recursos → relatórios CSV → configurações
- Notificações (Realtime) e moderação

✅ **Critério:** cada mockup de "PLATAFORMA VILA PAINEL DE GESTAO" funciona com dados reais.

## Fase 7 · Qualidade e lançamento

- Testes: Vitest + Playwright (rotas críticas: registo, criar comunidade, painel admin)
- Acessibilidade WCAG AA · PWA instalável · imagens otimizadas
- Observabilidade simples (logs de erros no frontend)
- Deploy: Vercel (web) + Supabase Cloud — preview por ambiente

## Riscos e mitigação

| Risco | Mitigação |
|---|---|
| Migração do router ad-hoc quebra 60+ views | Mover módulo a módulo, mantendo `?tab=` compatível (redirects de hash) — nunca reescrever a view |
| Dados geométricos pesados | Pré-processar topojson (simplificação) e servir GeoJSON comprimido por continente |
| IA sem ancoragem (alucinação) | RAG estrito: sem contexto do banco → responder "ainda não tenho dados para essa região" |
| Comunidades de spam | Moderador de comunidade obrigatório + estado pendente até aprovação |
