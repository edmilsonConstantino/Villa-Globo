import { Router, type Request } from 'express';
import crypto from 'node:crypto';
import { db } from './db';
import { currentUser, requireAuth, requireRole, type SessionUser } from './auth';
import { ESTADOS, clean, estadoDeLista, lerTerritorio, temTerritorio } from './shared';

type AuthRequest = Request & { user?: SessionUser };

const utilizador = (req: Request): SessionUser => (req as AuthRequest).user!;

const SELECT_INQUIRY = `
  select i.id, i.pergunta, i.contexto, i.pais_id, i.opcoes, i.abre_em, i.fecha_em,
         i.estado, i.criado_em,
         t.nome as pais_nome, t.slug as pais_slug, t.iso2 as pais_iso2,
         t.bandeira_url as pais_bandeira,
         (select count(*) from inquiry_vote v where v.consulta_id = i.id) as total_votos
    from inquiry i
    left join territory t on t.id = i.pais_id
`;

const normalizarOpcoes = (value: unknown): string[] | null => {
  if (!Array.isArray(value)) return null;
  const opcoes = value.map((o) => clean(o, 140)).filter(Boolean);
  if (opcoes.length < 2 || opcoes.length > 8) return null;
  return opcoes;
};

/** Data (AAAA-MM-DD) ou data e hora (AAAA-MM-DD HH:MM[:SS]); vazio = null. */
function normalizarData(value: unknown): string | null {
  const raw = clean(value, 30).replace('T', ' ');
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(raw)) return null;
  return raw.length === 10 ? raw : raw.length === 16 ? `${raw}:00` : raw;
}

function lerOpcoes(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map((o) => String(o)) : [];
  } catch {
    return [];
  }
}

function formatarConsulta(row: Record<string, unknown>, minhaVoto: number | null): Record<string, unknown> {
  const opcoes = lerOpcoes((row.opcoes as string | null) ?? null);
  const votos = new Array<number>(opcoes.length).fill(0);
  const counts = db
    .prepare('select opcao_idx, count(*) as n from inquiry_vote where consulta_id = ? group by opcao_idx')
    .all(row.id) as { opcao_idx: number; n: number }[];
  for (const c of counts) {
    if (c.opcao_idx >= 0 && c.opcao_idx < votos.length) votos[c.opcao_idx] = c.n;
  }
  const { opcoes: _rawOpcoes, ...rest } = row;
  return {
    ...rest,
    opcoes,
    votos,
    total_votos: Number(row.total_votos ?? 0),
    meu_voto: minhaVoto,
  };
}

function lerConsulta(id: string, user: SessionUser | null): Record<string, unknown> | null {
  const row = db.prepare(`${SELECT_INQUIRY} where i.id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const voto = user
    ? (db
        .prepare('select opcao_idx from inquiry_vote where consulta_id = ? and perfil_id = ?')
        .get(id, user.id) as { opcao_idx: number } | undefined)
    : undefined;
  return formatarConsulta(row, voto?.opcao_idx ?? null);
}

export const inquiriesRouter = Router();

// ---------- Listar consultas ----------
inquiriesRouter.get('/', (req, res) => {
  const user = currentUser(req);
  const estadoPedido = typeof req.query.estado === 'string' ? req.query.estado.trim() : '';
  const estado = estadoDeLista(estadoPedido, user, res, 'estas consultas');
  if (!estado) return;

  const where = ['i.estado = @estado'];
  const params: Record<string, unknown> = { estado };
  const pais = typeof req.query.pais === 'string' ? req.query.pais.trim() : '';
  if (pais) {
    where.push('(t.slug = @pais or lower(t.iso2) = lower(@pais))');
    params.pais = pais;
  }

  const rows = db
    .prepare(`${SELECT_INQUIRY} where ${where.join(' and ')} order by i.criado_em desc, i.rowid desc`)
    .all(params) as Record<string, unknown>[];

  const meus = new Map<string, number>();
  if (user) {
    const votos = db
      .prepare('select consulta_id, opcao_idx from inquiry_vote where perfil_id = ?')
      .all(user.id) as { consulta_id: string; opcao_idx: number }[];
    for (const v of votos) meus.set(v.consulta_id, v.opcao_idx);
  }

  res.json({
    data: rows.map((row) => formatarConsulta(row, meus.get(String(row.id)) ?? null)),
  });
});

// ---------- Criar consulta (só moderador ou gestor) ----------
const moderar = requireRole('moderador_comunidade', 'gestor');

inquiriesRouter.post('/', moderar, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const pergunta = clean(body.pergunta, 240);
  if (pergunta.length < 2) {
    res.status(400).json({ error: 'Escreve a pergunta da consulta.' });
    return;
  }
  const opcoes = normalizarOpcoes(body.opcoes);
  if (!opcoes) {
    res.status(400).json({ error: 'Indica entre 2 e 8 opções de resposta.' });
    return;
  }

  const estado = clean(body.estado, 20) || 'publicado';
  if (!(ESTADOS as readonly string[]).includes(estado)) {
    res.status(400).json({ error: 'Estado inválido.' });
    return;
  }

  let fechaEm: string | null = null;
  if (body.fecha_em !== undefined && body.fecha_em !== null && body.fecha_em !== '') {
    fechaEm = normalizarData(body.fecha_em);
    if (!fechaEm) {
      res.status(400).json({ error: 'A data de fim tem de estar no formato AAAA-MM-DD.' });
      return;
    }
  }

  const territorio = lerTerritorio(body);
  if ('error' in territorio) {
    res.status(400).json({ error: territorio.error });
    return;
  }

  const id = crypto.randomUUID();
  db.prepare(
    `insert into inquiry (id, pergunta, contexto, pais_id, opcoes, fecha_em, estado)
     values (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    pergunta,
    clean(body.contexto, 2000) || null,
    territorio.id,
    JSON.stringify(opcoes),
    fechaEm,
    estado
  );

  res.status(201).json({ data: lerConsulta(id, utilizador(req)) });
});

// ---------- Editar consulta (só moderador ou gestor) ----------
inquiriesRouter.patch('/:id', moderar, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const atual = db.prepare('select id from inquiry where id = ?').get(req.params.id) as
    | { id: string }
    | undefined;
  if (!atual) {
    res.status(404).json({ error: 'Consulta não encontrada.' });
    return;
  }

  const sets: string[] = [];
  const params: Record<string, unknown> = { id: atual.id };

  if (body.pergunta !== undefined) {
    const pergunta = clean(body.pergunta, 240);
    if (pergunta.length < 2) {
      res.status(400).json({ error: 'Escreve a pergunta da consulta.' });
      return;
    }
    sets.push('pergunta = @pergunta');
    params.pergunta = pergunta;
  }
  if (body.contexto !== undefined) {
    sets.push('contexto = @contexto');
    params.contexto = clean(body.contexto, 2000) || null;
  }
  if (body.opcoes !== undefined) {
    const opcoes = normalizarOpcoes(body.opcoes);
    if (!opcoes) {
      res.status(400).json({ error: 'Indica entre 2 e 8 opções de resposta.' });
      return;
    }
    sets.push('opcoes = @opcoes');
    params.opcoes = JSON.stringify(opcoes);
  }
  if (body.fecha_em !== undefined) {
    if (body.fecha_em === null || body.fecha_em === '') {
      sets.push('fecha_em = null');
    } else {
      const fechaEm = normalizarData(body.fecha_em);
      if (!fechaEm) {
        res.status(400).json({ error: 'A data de fim tem de estar no formato AAAA-MM-DD.' });
        return;
      }
      sets.push('fecha_em = @fecha_em');
      params.fecha_em = fechaEm;
    }
  }
  if (temTerritorio(body)) {
    const territorio = lerTerritorio(body);
    if ('error' in territorio) {
      res.status(400).json({ error: territorio.error });
      return;
    }
    sets.push('pais_id = @pais_id');
    params.pais_id = territorio.id;
  }
  if (body.estado !== undefined) {
    const estado = clean(body.estado, 20);
    if (!(ESTADOS as readonly string[]).includes(estado)) {
      res.status(400).json({ error: 'Estado inválido.' });
      return;
    }
    sets.push('estado = @estado');
    params.estado = estado;
  }

  if (sets.length > 0) {
    db.prepare(`update inquiry set ${sets.join(', ')} where id = @id`).run(params);
  }
  res.json({ data: lerConsulta(atual.id, utilizador(req)) });
});

// ---------- Apagar consulta (só moderador ou gestor) ----------
inquiriesRouter.delete('/:id', moderar, (req, res) => {
  const resultado = db.prepare('delete from inquiry where id = ?').run(req.params.id);
  if (resultado.changes === 0) {
    res.status(404).json({ error: 'Consulta não encontrada.' });
    return;
  }
  res.json({ ok: true });
});

// ---------- Votar (qualquer pessoa com sessão; um voto por consulta) ----------
inquiriesRouter.post('/:id/vote', requireAuth, (req, res) => {
  const user = utilizador(req);
  const consulta = db
    .prepare('select id, pergunta, estado, fecha_em, opcoes from inquiry where id = ?')
    .get(req.params.id) as
    | { id: string; pergunta: string; estado: string; fecha_em: string | null; opcoes: string }
    | undefined;

  if (!consulta) {
    res.status(404).json({ error: 'Consulta não encontrada.' });
    return;
  }
  if (consulta.estado !== 'publicado') {
    res.status(409).json({ error: 'Esta consulta não está publicada.' });
    return;
  }
  const hoje = new Date().toISOString().slice(0, 10);
  if (consulta.fecha_em && consulta.fecha_em.slice(0, 10) < hoje) {
    res.status(409).json({ error: 'Esta consulta já fechou.' });
    return;
  }

  const opcoes = lerOpcoes(consulta.opcoes);
  const opcaoIdx = Number(req.body?.opcao_idx);
  if (!Number.isInteger(opcaoIdx) || opcaoIdx < 0 || opcaoIdx >= opcoes.length) {
    res.status(400).json({ error: 'Opção de voto inválida.' });
    return;
  }

  const existente = db
    .prepare('select id, opcao_idx from inquiry_vote where consulta_id = ? and perfil_id = ?')
    .get(consulta.id, user.id) as { id: string; opcao_idx: number } | undefined;

  if (existente) {
    if (existente.opcao_idx === opcaoIdx) {
      res.status(409).json({ error: 'Já votaste nesta opção.' });
      return;
    }
    db.prepare('update inquiry_vote set opcao_idx = ? where id = ?').run(opcaoIdx, existente.id);
  } else {
    db.prepare(
      'insert into inquiry_vote (consulta_id, perfil_id, opcao_idx) values (?, ?, ?)'
    ).run(consulta.id, user.id, opcaoIdx);
  }

  res.status(existente ? 200 : 201).json({ data: lerConsulta(consulta.id, user) });
});
