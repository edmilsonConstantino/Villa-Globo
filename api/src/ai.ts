import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from './db';
import { currentUser } from './auth';
import { clean } from './shared';

/** VILA AI: responde com dados reais do banco (projetos e comunidades publicados). */

const TEMA_LABEL: Record<string, string> = {
  ambiente: 'Ambiente',
  educacao: 'Educação',
  cultura: 'Cultura',
  tecnologia: 'Tecnologia',
  saude: 'Saúde',
  direitos_humanos: 'Direitos Humanos',
  empreendedorismo: 'Empreendedorismo',
  outros: 'Outros',
};

const TEMA_PALAVRAS: Record<string, string[]> = {
  ambiente: ['ambiente', 'ambiental', 'clima', 'oceano', 'oceanos', 'mar', 'floresta', 'reciclagem', 'poluicao', 'natureza'],
  educacao: ['educacao', 'educar', 'escola', 'escolas', 'ensino', 'formacao', 'estudante', 'estudantes', 'professor', 'professores'],
  cultura: ['cultura', 'cultural', 'arte', 'artes', 'musica', 'teatro', 'patrimonio', 'museu'],
  tecnologia: ['tecnologia', 'tecnologico', 'digital', 'informatica', 'software', 'ia', 'inteligencia artificial', 'codigo'],
  saude: ['saude', 'medico', 'medica', 'hospital', 'doenca', 'saudavel', 'mental'],
  direitos_humanos: ['direitos humanos', 'direitos', 'igualdade', 'liberdade', 'justica', 'democracia'],
  empreendedorismo: ['empreendedorismo', 'empreender', 'startup', 'startups', 'negocio', 'negocios', 'financiamento', 'investimento'],
};

const CIDADES: Record<string, string> = {
  lisboa: 'pt', porto: 'pt', coimbra: 'pt', braga: 'pt', faro: 'pt', aveiro: 'pt', setubal: 'pt', madeira: 'pt', acores: 'pt',
  'sao paulo': 'br', 'rio de janeiro': 'br', brasilia: 'br', salvador: 'br', 'belo horizonte': 'br', recife: 'br', fortaleza: 'br', curitiba: 'br', manaus: 'br', 'porto alegre': 'br',
  maputo: 'mz', luanda: 'ao', praia: 'cv', bissau: 'gw', dili: 'tl', 'sao tome': 'st',
};

const PAISES_ALIAS: Record<string, string> = {
  holanda: 'nl', 'paises baixos': 'nl', inglaterra: 'gb', escocia: 'gb', 'pais de gales': 'gb', 'reino unido': 'gb',
  eua: 'us', 'estados unidos': 'us', 'estados unidos da america': 'us', 'republica checa': 'cz', 'chequia': 'cz',
};

const normalizar = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

interface Territorio {
  id: string;
  nome: string;
  slug: string;
  iso2: string;
}

let paisesCache: { nomeNorm: string; iso2: string }[] | null = null;

function paises() {
  if (!paisesCache) {
    const rows = db
      .prepare("select nome, iso2 from territory where kind = 'pais'")
      .all() as { nome: string; iso2: string }[];
    paisesCache = rows.map((r) => ({ nomeNorm: normalizar(r.nome), iso2: r.iso2 }));
  }
  return paisesCache;
}

/** Procura um país na pergunta: cidades, aliases e nomes da tabela territory. */
function detetarTerritorio(perguntaNorm: string): Territorio | null {
  const comEspacos = ` ${perguntaNorm} `;
  const contem = (frase: string) => frase.length >= 2 && comEspacos.includes(` ${frase} `);

  for (const [cidade, iso2] of Object.entries(CIDADES)) {
    if (contem(cidade)) return lerPorIso2(iso2);
  }
  for (const [alias, iso2] of Object.entries(PAISES_ALIAS)) {
    if (contem(alias)) return lerPorIso2(iso2);
  }
  for (const p of paises()) {
    if (p.nomeNorm.length >= 4 && contem(p.nomeNorm)) return lerPorIso2(p.iso2);
  }
  return null;
}

function lerPorIso2(iso2: string): Territorio | null {
  const row = db
    .prepare("select id, nome, slug, iso2 from territory where kind = 'pais' and lower(iso2) = lower(?)")
    .get(iso2) as Territorio | undefined;
  return row ?? null;
}

function detetarTema(perguntaNorm: string): string | null {
  let melhor: string | null = null;
  let melhorPontos = 0;
  for (const [tema, palavras] of Object.entries(TEMA_PALAVRAS)) {
    let pontos = 0;
    for (const palavra of palavras) {
      if (new RegExp(`(^|\\s)${palavra}(\\s|$)`).test(perguntaNorm)) pontos += 1;
    }
    if (pontos > melhorPontos) {
      melhor = tema;
      melhorPontos = pontos;
    }
  }
  return melhor;
}

function linkProjeto(tema: string) {
  if (tema === 'saude') return '/impacto/saude';
  if (tema === 'tecnologia') return '/impacto/tecnologia';
  if (tema === 'empreendedorismo') return '/impacto/empreendedorismo';
  if (tema === 'direitos_humanos') return '/impacto/direitos-humanos';
  if (tema === 'cultura') return '/impacto/cultura';
  return '/impacto';
}

function linkComunidade(tema: string) {
  if (tema === 'ambiente') return '/comunidade/ambiente';
  if (tema === 'educacao') return '/comunidade/educacao';
  if (tema === 'cultura') return '/comunidade/cultura';
  return '/comunidade/explorar';
}

interface Fonte {
  tipo: 'projeto' | 'comunidade';
  id: string;
  nome: string;
  tema: string;
  link: string;
  detalhe: string;
}

function procurarProjetos(territorio: Territorio | null, tema: string | null) {
  const where = ["p.estado = 'publicado'"];
  const params: Record<string, unknown> = {};
  if (territorio) {
    where.push('(p.pais_id = @t or p.territorio_id = @t)');
    params.t = territorio.id;
  }
  if (tema) {
    where.push('p.tema = @tema');
    params.tema = tema;
  }
  return db
    .prepare(
      `select p.id, p.nome, p.tema, p.descricao, p.progresso
         from project p
        where ${where.join(' and ')}
        order by p.atualizado_em desc, p.criado_em desc
        limit 5`
    )
    .all(params) as { id: string; nome: string; tema: string; descricao: string | null; progresso: number }[];
}

function procurarComunidades(territorio: Territorio | null, tema: string | null) {
  const where = ["c.estado = 'publicado'"];
  const params: Record<string, unknown> = {};
  if (territorio) {
    where.push('c.pais_id = @t');
    params.t = territorio.id;
  }
  if (tema) {
    where.push('c.tema = @tema');
    params.tema = tema;
  }
  return db
    .prepare(
      `select c.id, c.nome, c.tema, c.descricao,
              (select count(*) from community_member m where m.comunidade_id = c.id) as membros
         from community c
        where ${where.join(' and ')}
        order by c.atualizado_em desc, c.criado_em desc
        limit 5`
    )
    .all(params) as { id: string; nome: string; tema: string; descricao: string | null; membros: number }[];
}

const cortar = (texto: string | null, max = 120) => {
  const t = (texto ?? '').trim().replace(/\s+/g, ' ');
  if (!t) return '';
  return t.length > max ? `${t.slice(0, max - 1).trim()}…` : t;
};

const lerMensagens = (raw: string | null): unknown[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

function gravarConversa(
  perfilId: string,
  conversaId: string | null,
  pergunta: string,
  resposta: string,
  fontes: Fonte[]
): { id: string; guardada: boolean } {
  const agora = new Date().toISOString();
  const novas = [
    { papel: 'utilizador', texto: pergunta, criado_em: agora },
    { papel: 'assistente', texto: resposta, fontes, criado_em: agora },
  ];

  if (conversaId) {
    const existente = db
      .prepare('select id, mensagens from ai_conversation where id = ? and perfil_id = ?')
      .get(conversaId, perfilId) as { id: string; mensagens: string } | undefined;
    if (existente) {
      const mensagens = [...lerMensagens(existente.mensagens), ...novas].slice(-100);
      db.prepare("update ai_conversation set mensagens = ?, atualizado_em = datetime('now') where id = ?").run(
        JSON.stringify(mensagens),
        existente.id
      );
      return { id: existente.id, guardada: true };
    }
  }

  const id = crypto.randomUUID();
  db.prepare('insert into ai_conversation (id, perfil_id, mensagens) values (?, ?, ?)').run(
    id,
    perfilId,
    JSON.stringify(novas)
  );
  return { id, guardada: true };
}

export const aiRouter = Router();

aiRouter.post('/', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const pergunta = clean(body.pergunta, 500);
  if (pergunta.length < 2) {
    res.status(400).json({ error: 'Escreve a tua pergunta.' });
    return;
  }

  const perguntaNorm = normalizar(pergunta);
  const territorio = detetarTerritorio(perguntaNorm);
  const tema = detetarTema(perguntaNorm);
  const temaLabel = tema ? TEMA_LABEL[tema] ?? tema : null;

  const fontes: Fonte[] = [];
  let resposta: string;

  const querCriar = /\b(criar|registar|registrar|abrir)\b/.test(perguntaNorm) && /\bcomunidade\b/.test(perguntaNorm);

  if (querCriar) {
    resposta =
      'Para criar uma comunidade na VILA:\n\n' +
      '1. Entra na tua conta (ou cria uma).\n' +
      '2. Abre a página Criar Comunidade em /comunidade/criar.\n' +
      '3. Escolhe o nome, o tema e o país.\n' +
      '4. Envia para moderação. Quando for aprovada, fica publicada.\n\n' +
      'Podes começar em /comunidade/criar.';
  } else {
    const projetos = procurarProjetos(territorio, tema);
    const comunidades = procurarComunidades(territorio, tema);

    for (const p of projetos) {
      const detalhe = [TEMA_LABEL[p.tema] ?? p.tema, `${p.progresso}% concluído`, cortar(p.descricao)]
        .filter(Boolean)
        .join(' · ');
      fontes.push({ tipo: 'projeto', id: p.id, nome: p.nome, tema: p.tema, link: linkProjeto(p.tema), detalhe });
    }
    for (const c of comunidades) {
      const detalhe = [`${TEMA_LABEL[c.tema] ?? c.tema}`, `${c.membros} membros`, cortar(c.descricao)]
        .filter(Boolean)
        .join(' · ');
      fontes.push({ tipo: 'comunidade', id: c.id, nome: c.nome, tema: c.tema, link: linkComunidade(c.tema), detalhe });
    }

    if (fontes.length === 0) {
      if (territorio) {
        resposta = `De momento, ainda não tenho dados para essa região (${territorio.nome}).`;
      } else if (temaLabel) {
        resposta = `De momento, ainda não tenho dados publicados sobre o tema ${temaLabel}.`;
      } else {
        resposta = 'De momento, ainda não tenho dados publicados para responder a essa pergunta.';
      }
    } else {
      const partes: string[] = [];
      const onde = territorio ? ` em ${territorio.nome}` : '';
      const sobre = temaLabel ? ` sobre ${temaLabel}` : '';
      partes.push(`Aqui está o que encontrei${onde}${sobre}:`);

      if (projetos.length > 0) {
        partes.push(
          `Projetos publicados (${projetos.length}):\n` +
            projetos.map((p) => `• ${p.nome} — ${TEMA_LABEL[p.tema] ?? p.tema}, ${p.progresso}% concluído`).join('\n')
        );
      }
      if (comunidades.length > 0) {
        partes.push(
          `Comunidades publicadas (${comunidades.length}):\n` +
            comunidades
              .map((c) => `• ${c.nome} — ${TEMA_LABEL[c.tema] ?? c.tema}, ${c.membros} membros`)
              .join('\n')
        );
      }
      partes.push('Usa as ligações abaixo para ver cada projeto ou comunidade.');
      resposta = partes.join('\n\n');
    }
  }

  const user = currentUser(req);
  let conversaId: string | null = null;
  let guardada = false;
  if (user) {
    const pedido = clean(body.conversa_id, 80) || null;
    const r = gravarConversa(user.id, pedido, pergunta, resposta, fontes);
    conversaId = r.id;
    guardada = r.guardada;
  }

  const sugestoes: string[] = [];
  if (!territorio && !tema) {
    sugestoes.push('O que posso fazer em Lisboa?', 'Que projetos existem em Portugal?', 'Como criar uma comunidade na VILA?');
  } else if (territorio && !tema) {
    sugestoes.push(`Comunidades em ${territorio.nome}`, `Projetos de ambiente em ${territorio.nome}`, 'Como criar uma comunidade na VILA?');
  } else {
    sugestoes.push('O que posso fazer em Lisboa?', 'Que projetos existem em Portugal?', 'Comunidades no Brasil');
  }

  res.json({
    data: {
      resposta,
      fontes,
      territorio: territorio ?? null,
      tema,
      sugestoes,
      conversa_id: conversaId,
      guardada,
    },
  });
});
