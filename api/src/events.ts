import { Router, type Request } from 'express';
import crypto from 'node:crypto';
import { db } from './db';
import { currentUser, requireAuth, requireRole, type SessionUser } from './auth';
import { ESTADOS, clean, estadoDeLista, lerTerritorio, podeModerar, temTerritorio } from './shared';

type AuthRequest = Request & { user?: SessionUser };

const utilizador = (req: Request): SessionUser => (req as AuthRequest).user!;

/** Aceita AAAA-MM-DD ou AAAA-MM-DD HH:MM[:SS] e devolve AAAA-MM-DD HH:MM:SS. */
function normalizarDataHora(value: unknown): string | null {
  const raw = clean(value, 30).replace('T', ' ');
  if (!raw) return null;
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2})(?::(\d{2}))?)?$/);
  if (!match) return null;
  const hora = match[2] ?? '00:00';
  const seg = match[3] ?? '00';
  const data = `${match[1]} ${hora}:${seg}`;
  const teste = new Date(data.replace(' ', 'T'));
  if (Number.isNaN(teste.getTime())) return null;
  return data;
}

/** Valida a lotação vinda do corpo (número >= 0, ou vazio para sem limite). */
function lerLotacao(
  value: unknown
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === '') return { ok: true, value: null };
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return { ok: false, error: 'A lotação tem de ser um número igual ou maior que zero.' };
  }
  return { ok: true, value: Math.floor(n) };
}

/** Lê inscricao_params (JSON) e devolve a lotação, se existir. */
function lerLotacaoParams(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { lotacao?: unknown };
    const lotacao = lerLotacao(parsed.lotacao);
    return lotacao.ok ? lotacao.value : null;
  } catch {
    return null;
  }
}

const SELECT_EVENT = `
  select e.id, e.titulo, e.descricao, e.comeca_em, e.termina_em, e.local,
         e.territorio_id, e.online_url, e.inscricao_params, e.estado, e.criado_em,
         t.nome as territorio_nome, t.slug as territorio_slug,
         t.iso2 as territorio_iso2, t.bandeira_url as territorio_bandeira,
         t.regiao as territorio_regiao,
         (select count(*) from event_attendance a
           where a.evento_id = e.id and a.estado in ('inscrito','compareceu')) as inscritos,
         exists(
           select 1 from event_attendance a2
            where a2.evento_id = e.id and a2.perfil_id = @user
              and a2.estado in ('inscrito','compareceu')
         ) as sou_inscrito
    from event e
    left join territory t on t.id = e.territorio_id
`;

function formatarEvento(row: Record<string, unknown>): Record<string, unknown> {
  const inscritos = Number(row.inscritos ?? 0);
  const lotacao = lerLotacaoParams((row.inscricao_params as string | null) ?? null);
  const vagas = lotacao === null ? null : Math.max(0, lotacao - inscritos);
  const online = Boolean(row.online_url);
  const local = Boolean(row.local);
  const modalidade = online && local ? 'hibrido' : online ? 'online' : 'presencial';
  const { inscricao_params: _params, ...rest } = row;

  return {
    ...rest,
    inscritos,
    sou_inscrito: Boolean(row.sou_inscrito),
    lotacao,
    vagas,
    esgotado: lotacao !== null && inscritos >= lotacao,
    modalidade,
  };
}

function lerEvento(id: string, userId: string): Record<string, unknown> | null {
  const row = db
    .prepare(`${SELECT_EVENT} where e.id = @id`)
    .get({ id, user: userId }) as Record<string, unknown> | undefined;
  return row ? formatarEvento(row) : null;
}

function lerInscritos(eventoId: string) {
  return db
    .prepare(
      `select a.id, a.evento_id, a.perfil_id, a.estado,
              p.nome as perfil_nome, p.email as perfil_email, p.handle as perfil_handle
         from event_attendance a
         join profile p on p.id = a.perfil_id
        where a.evento_id = ?
        order by a.rowid`
    )
    .all(eventoId);
}

export const eventsRouter = Router();

// ---------- Listar eventos ----------
// Por omissão devolve só os publicados. Moderadores e gestores podem pedir
// ?estado=pendente|rascunho|arquivado|rejeitado.
eventsRouter.get('/', (req, res) => {
  const user = currentUser(req);
  const estadoPedido = typeof req.query.estado === 'string' ? req.query.estado.trim() : '';
  const estado = estadoDeLista(estadoPedido, user, res, 'estes eventos');
  if (!estado) return;

  const where: string[] = ['e.estado = @estado'];
  const params: Record<string, unknown> = { estado, user: user?.id ?? '' };

  const pais = typeof req.query.pais === 'string' ? req.query.pais.trim() : '';
  if (pais) {
    where.push('(t.slug = @pais or lower(t.iso2) = lower(@pais))');
    params.pais = pais;
  }
  if (req.query.futuro === '1') {
    where.push("e.comeca_em >= datetime('now')");
  }
  if (req.query.tipo === 'online') {
    where.push("e.online_url is not null and trim(e.online_url) <> ''");
  } else if (req.query.tipo === 'presencial') {
    where.push("coalesce(trim(e.local), '') <> ''");
  }

  const rows = db
    .prepare(`${SELECT_EVENT} where ${where.join(' and ')} order by e.comeca_em asc`)
    .all(params) as Record<string, unknown>[];

  res.json({ data: rows.map(formatarEvento) });
});

// ---------- Criar evento (só moderador ou gestor) ----------
const moderar = requireRole('moderador_comunidade', 'gestor');

eventsRouter.post('/', moderar, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const titulo = clean(body.titulo, 160) || clean(body.nome, 160);
  const descricao = clean(body.descricao, 5000);

  if (titulo.length < 2) {
    res.status(400).json({ error: 'Escreve o título do evento.' });
    return;
  }

  const comecaEm = normalizarDataHora(body.comeca_em ?? body.data);
  if (!comecaEm) {
    res.status(400).json({ error: 'Indica a data de início (AAAA-MM-DD ou AAAA-MM-DD HH:MM).' });
    return;
  }

  let terminaEm: string | null = null;
  if (body.termina_em !== undefined && body.termina_em !== null && body.termina_em !== '') {
    terminaEm = normalizarDataHora(body.termina_em);
    if (!terminaEm) {
      res.status(400).json({ error: 'A data de fim tem de estar no formato AAAA-MM-DD HH:MM.' });
      return;
    }
    if (terminaEm < comecaEm) {
      res.status(400).json({ error: 'A data de fim não pode ser anterior ao início.' });
      return;
    }
  }

  const local = clean(body.local, 200) || null;
  const onlineUrl = clean(body.online_url, 400) || null;
  const estado = clean(body.estado, 20) || 'publicado';
  if (!(ESTADOS as readonly string[]).includes(estado)) {
    res.status(400).json({ error: 'Estado inválido.' });
    return;
  }

  const territorio = lerTerritorio(body);
  if ('error' in territorio) {
    res.status(400).json({ error: territorio.error });
    return;
  }

  const lotacao = lerLotacao(
    body.lotacao ?? (body.inscricao_params as Record<string, unknown> | undefined)?.lotacao
  );
  if ('error' in lotacao) {
    res.status(400).json({ error: lotacao.error });
    return;
  }

  const id = crypto.randomUUID();
  db.prepare(
    `insert into event
       (id, titulo, descricao, comeca_em, termina_em, local, territorio_id, online_url, inscricao_params, estado)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    titulo,
    descricao || null,
    comecaEm,
    terminaEm,
    local,
    territorio.id,
    onlineUrl,
    lotacao.value === null ? null : JSON.stringify({ lotacao: lotacao.value }),
    estado
  );

  res.status(201).json({ data: lerEvento(id, '') });
});

// ---------- Ver um evento ----------
eventsRouter.get('/:id', (req, res) => {
  const user = currentUser(req);
  const evento = lerEvento(req.params.id, user?.id ?? '');
  if (!evento) {
    res.status(404).json({ error: 'Evento não encontrado.' });
    return;
  }
  if (evento.estado !== 'publicado') {
    if (!user) {
      res.status(401).json({ error: 'Precisas de entrar para ver este evento.' });
      return;
    }
    if (!podeModerar(user)) {
      res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
      return;
    }
  }
  res.json({ data: evento });
});

// ---------- Editar evento (só moderador ou gestor) ----------
eventsRouter.patch('/:id', moderar, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const atual = db.prepare('select id from event where id = ?').get(req.params.id) as
    | { id: string }
    | undefined;
  if (!atual) {
    res.status(404).json({ error: 'Evento não encontrado.' });
    return;
  }

  const sets: string[] = [];
  const params: Record<string, unknown> = { id: atual.id };

  if (body.titulo !== undefined || body.nome !== undefined) {
    const titulo = clean(body.titulo ?? body.nome, 160);
    if (titulo.length < 2) {
      res.status(400).json({ error: 'Escreve o título do evento.' });
      return;
    }
    sets.push('titulo = @titulo');
    params.titulo = titulo;
  }
  if (body.descricao !== undefined) {
    sets.push('descricao = @descricao');
    params.descricao = clean(body.descricao, 5000) || null;
  }
  if (body.comeca_em !== undefined || body.data !== undefined) {
    const comecaEm = normalizarDataHora(body.comeca_em ?? body.data);
    if (!comecaEm) {
      res.status(400).json({ error: 'Indica a data de início (AAAA-MM-DD ou AAAA-MM-DD HH:MM).' });
      return;
    }
    sets.push('comeca_em = @comeca_em');
    params.comeca_em = comecaEm;
  }
  if (body.termina_em !== undefined) {
    if (body.termina_em === null || body.termina_em === '') {
      sets.push('termina_em = null');
    } else {
      const terminaEm = normalizarDataHora(body.termina_em);
      if (!terminaEm) {
        res.status(400).json({ error: 'A data de fim tem de estar no formato AAAA-MM-DD HH:MM.' });
        return;
      }
      sets.push('termina_em = @termina_em');
      params.termina_em = terminaEm;
    }
  }
  if (body.local !== undefined) {
    sets.push('local = @local');
    params.local = clean(body.local, 200) || null;
  }
  if (body.online_url !== undefined) {
    sets.push('online_url = @online_url');
    params.online_url = clean(body.online_url, 400) || null;
  }
  if (temTerritorio(body)) {
    const territorio = lerTerritorio(body);
    if ('error' in territorio) {
      res.status(400).json({ error: territorio.error });
      return;
    }
    sets.push('territorio_id = @territorio_id');
    params.territorio_id = territorio.id;
  }
  if (body.lotacao !== undefined || body.inscricao_params !== undefined) {
    const lotacao = lerLotacao(
      body.lotacao ?? (body.inscricao_params as Record<string, unknown> | undefined)?.lotacao
    );
    if ('error' in lotacao) {
      res.status(400).json({ error: lotacao.error });
      return;
    }
    if (lotacao.value === null) {
      sets.push('inscricao_params = null');
    } else {
      sets.push('inscricao_params = @inscricao_params');
      params.inscricao_params = JSON.stringify({ lotacao: lotacao.value });
    }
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

  if (sets.length === 0) {
    res.json({ data: lerEvento(atual.id, utilizador(req).id) });
    return;
  }
  if (params.comeca_em !== undefined || params.termina_em !== undefined) {
    const atualRow = db
      .prepare('select comeca_em, termina_em from event where id = ?')
      .get(atual.id) as { comeca_em: string; termina_em: string | null };
    const comeca = String(params.comeca_em ?? atualRow.comeca_em);
    const termina =
      params.termina_em !== undefined
        ? (params.termina_em as string | null)
        : atualRow.termina_em;
    if (termina && termina < comeca) {
      res.status(400).json({ error: 'A data de fim não pode ser anterior ao início.' });
      return;
    }
  }

  db.prepare(`update event set ${sets.join(', ')} where id = @id`).run(params);
  res.json({ data: lerEvento(atual.id, utilizador(req).id) });
});

// ---------- Apagar evento (só moderador ou gestor) ----------
eventsRouter.delete('/:id', moderar, (req, res) => {
  const resultado = db.prepare('delete from event where id = ?').run(req.params.id);
  if (resultado.changes === 0) {
    res.status(404).json({ error: 'Evento não encontrado.' });
    return;
  }
  res.json({ ok: true });
});

// ---------- Inscrever-se num evento ----------
eventsRouter.post('/:id/signup', requireAuth, (req, res) => {
  const user = utilizador(req);
  const evento = db
    .prepare('select id, estado, comeca_em, termina_em, inscricao_params from event where id = ?')
    .get(req.params.id) as
    | {
        id: string;
        estado: string;
        comeca_em: string;
        termina_em: string | null;
        inscricao_params: string | null;
      }
    | undefined;

  if (!evento) {
    res.status(404).json({ error: 'Evento não encontrado.' });
    return;
  }
  if (evento.estado !== 'publicado') {
    res.status(409).json({ error: 'Este evento não está publicado.' });
    return;
  }

  const agora = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const fim = evento.termina_em ?? evento.comeca_em;
  if (fim < agora) {
    res.status(409).json({ error: 'Este evento já terminou.' });
    return;
  }

  const existente = db
    .prepare('select id, estado from event_attendance where evento_id = ? and perfil_id = ?')
    .get(evento.id, user.id) as { id: string; estado: string } | undefined;

  if (existente && existente.estado !== 'cancelado') {
    res.status(409).json({ error: 'Já estás inscrito neste evento.' });
    return;
  }

  const lotacao = lerLotacaoParams(evento.inscricao_params);
  if (lotacao !== null) {
    const inscritos = (
      db
        .prepare(
          `select count(*) as n from event_attendance
            where evento_id = ? and estado in ('inscrito','compareceu')`
        )
        .get(evento.id) as { n: number }
    ).n;
    if (inscritos >= lotacao) {
      res.status(409).json({ error: 'O evento está lotado.' });
      return;
    }
  }

  if (existente) {
    db.prepare("update event_attendance set estado = 'inscrito' where id = ?").run(existente.id);
  } else {
    db.prepare(
      `insert into event_attendance (evento_id, perfil_id, estado)
       values (?, ?, 'inscrito')`
    ).run(evento.id, user.id);
  }

  res.status(existente ? 200 : 201).json({ data: lerEvento(evento.id, user.id) });
});

// ---------- Cancelar inscrição ----------
eventsRouter.delete('/:id/signup', requireAuth, (req, res) => {
  const user = utilizador(req);
  const evento = db.prepare('select id from event where id = ?').get(req.params.id) as
    | { id: string }
    | undefined;
  if (!evento) {
    res.status(404).json({ error: 'Evento não encontrado.' });
    return;
  }

  const resultado = db
    .prepare(
      `update event_attendance set estado = 'cancelado'
        where evento_id = ? and perfil_id = ? and estado in ('inscrito','compareceu')`
    )
    .run(evento.id, user.id);

  if (resultado.changes === 0) {
    res.status(404).json({ error: 'Não estás inscrito neste evento.' });
    return;
  }

  res.json({ ok: true, data: lerEvento(evento.id, user.id) });
});

// ---------- Lista de inscritos (só moderador ou gestor) ----------
eventsRouter.get('/:id/signups', moderar, (req, res) => {
  const evento = db.prepare('select id from event where id = ?').get(req.params.id) as
    | { id: string }
    | undefined;
  if (!evento) {
    res.status(404).json({ error: 'Evento não encontrado.' });
    return;
  }
  res.json({ data: lerInscritos(evento.id) });
});
