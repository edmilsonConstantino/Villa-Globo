import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import { db } from './db';
import { currentUser, requireAuth, requireRole, type SessionUser } from './auth';
import {
  ESTADOS,
  clean,
  estadoDeLista,
  lerTerritorio,
  normalizarTema,
  notificar,
  podeModerar,
  temTerritorio,
} from './shared';

type AuthRequest = Request & { user?: SessionUser };

const utilizador = (req: Request): SessionUser => (req as AuthRequest).user!;

const SELECT_NEWS = `
  select n.id, n.titulo, n.resumo, n.corpo, n.autor_id, n.tema,
         n.territorio_id, n.estado, n.publicado_em, n.criado_em,
         u.nome as autor_nome,
         t.nome as territorio_nome, t.slug as territorio_slug,
         t.iso2 as territorio_iso2, t.bandeira_url as territorio_bandeira,
         t.regiao as territorio_regiao
    from news_article n
    left join profile u on u.id = n.autor_id
    left join territory t on t.id = n.territorio_id
`;

function lerArtigo(id: string): Record<string, unknown> | null {
  const row = db.prepare(`${SELECT_NEWS} where n.id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  return row ?? null;
}

export const newsRouter = Router();

// ---------- Listar artigos ----------
// Por omissão devolve só os publicados. Moderadores e gestores podem pedir
// ?estado=pendente|rascunho|arquivado|rejeitado.
newsRouter.get('/', (req, res) => {
  const user = currentUser(req);
  const estadoPedido = typeof req.query.estado === 'string' ? req.query.estado.trim() : '';
  const estado = estadoDeLista(estadoPedido, user, res, 'estes artigos');
  if (!estado) return;

  const where: string[] = ['n.estado = @estado'];
  const params: Record<string, unknown> = { estado };

  const tema = normalizarTema(req.query.tema);
  if (req.query.tema && tema) {
    where.push('n.tema = @tema');
    params.tema = tema;
  }

  const pais = typeof req.query.pais === 'string' ? req.query.pais.trim() : '';
  if (pais) {
    where.push('(t.slug = @pais or lower(t.iso2) = lower(@pais))');
    params.pais = pais;
  }

  const rows = db
    .prepare(
      `${SELECT_NEWS} where ${where.join(' and ')}
        order by coalesce(n.publicado_em, n.criado_em) desc, n.rowid desc`
    )
    .all(params);
  res.json({ data: rows });
});

// ---------- Criar artigo ----------
newsRouter.post('/', requireAuth, (req, res) => {
  const user = utilizador(req);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const moderador = podeModerar(user);

  const titulo = clean(body.titulo, 180);
  const resumo = clean(body.resumo, 600);
  const corpo = clean(body.corpo, 20000);
  const temaInput = clean(body.tema, 40);
  const tema = temaInput ? normalizarTema(temaInput) : null;
  const estado = clean(body.estado, 20) || 'pendente';

  if (titulo.length < 2) {
    res.status(400).json({ error: 'Escreve o título do artigo.' });
    return;
  }
  if (temaInput && !tema) {
    res.status(400).json({ error: 'Escolhe um tema válido para o artigo.' });
    return;
  }
  if (!(ESTADOS as readonly string[]).includes(estado)) {
    res.status(400).json({ error: 'Estado inválido.' });
    return;
  }
  if (!moderador && estado !== 'rascunho' && estado !== 'pendente') {
    res.status(400).json({ error: 'O artigo novo só pode ficar como rascunho ou pendente.' });
    return;
  }

  const territorio = lerTerritorio(body);
  if ('error' in territorio) {
    res.status(400).json({ error: territorio.error });
    return;
  }

  const id = crypto.randomUUID();
  const publicadoEm = estado === 'publicado' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null;
  db.prepare(
    `insert into news_article
       (id, titulo, resumo, corpo, autor_id, tema, territorio_id, estado, publicado_em)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    titulo,
    resumo || null,
    corpo || null,
    user.id,
    tema,
    territorio.id,
    estado,
    publicadoEm
  );

  res.status(201).json({ data: lerArtigo(id) });
});

// ---------- Ver um artigo ----------
newsRouter.get('/:id', (req, res) => {
  const user = currentUser(req);
  const artigo = lerArtigo(req.params.id);
  if (!artigo) {
    res.status(404).json({ error: 'Artigo não encontrado.' });
    return;
  }
  if (artigo.estado !== 'publicado') {
    if (!user) {
      res.status(401).json({ error: 'Precisas de entrar para ver este artigo.' });
      return;
    }
    if (artigo.autor_id !== user.id && !podeModerar(user)) {
      res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
      return;
    }
  }
  res.json({ data: artigo });
});

// ---------- Editar artigo ----------
newsRouter.patch('/:id', requireAuth, (req, res) => {
  const user = utilizador(req);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const atual = db.prepare('select * from news_article where id = ?').get(req.params.id) as
    | {
        id: string;
        autor_id: string | null;
        estado: string;
        publicado_em: string | null;
      }
    | undefined;

  if (!atual) {
    res.status(404).json({ error: 'Artigo não encontrado.' });
    return;
  }

  const moderador = podeModerar(user);
  if (atual.autor_id !== user.id && !moderador) {
    res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
    return;
  }
  if (!moderador && atual.estado !== 'rascunho' && atual.estado !== 'pendente') {
    res.status(409).json({
      error: `O artigo está "${atual.estado}" e já não pode ser editado pelo autor.`,
    });
    return;
  }

  const sets: string[] = [];
  const params: Record<string, unknown> = { id: atual.id };

  if (body.titulo !== undefined) {
    const titulo = clean(body.titulo, 180);
    if (titulo.length < 2) {
      res.status(400).json({ error: 'Escreve o título do artigo.' });
      return;
    }
    sets.push('titulo = @titulo');
    params.titulo = titulo;
  }
  if (body.resumo !== undefined) {
    sets.push('resumo = @resumo');
    params.resumo = clean(body.resumo, 600) || null;
  }
  if (body.corpo !== undefined) {
    sets.push('corpo = @corpo');
    params.corpo = clean(body.corpo, 20000) || null;
  }
  if (body.tema !== undefined) {
    const temaInput = clean(body.tema, 40);
    if (temaInput) {
      const tema = normalizarTema(temaInput);
      if (!tema) {
        res.status(400).json({ error: 'Escolhe um tema válido para o artigo.' });
        return;
      }
      sets.push('tema = @tema');
      params.tema = tema;
    } else {
      sets.push('tema = null');
    }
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
  if (body.estado !== undefined) {
    const estado = clean(body.estado, 20);
    if (!(ESTADOS as readonly string[]).includes(estado)) {
      res.status(400).json({ error: 'Estado inválido.' });
      return;
    }
    if (!moderador && estado !== 'rascunho' && estado !== 'pendente') {
      res.status(403).json({ error: 'Só um moderador ou gestor pode publicar um artigo.' });
      return;
    }
    sets.push('estado = @estado');
    params.estado = estado;
    if (estado === 'publicado' && !atual.publicado_em) {
      sets.push("publicado_em = datetime('now')");
    }
  }

  if (sets.length === 0) {
    res.json({ data: lerArtigo(atual.id) });
    return;
  }

  db.prepare(`update news_article set ${sets.join(', ')} where id = @id`).run(params);
  res.json({ data: lerArtigo(atual.id) });
});

// ---------- Apagar artigo ----------
newsRouter.delete('/:id', requireAuth, (req, res) => {
  const user = utilizador(req);
  const atual = db.prepare('select id, autor_id, estado from news_article where id = ?').get(
    req.params.id
  ) as { id: string; autor_id: string | null; estado: string } | undefined;

  if (!atual) {
    res.status(404).json({ error: 'Artigo não encontrado.' });
    return;
  }

  const moderador = podeModerar(user);
  if (atual.autor_id !== user.id && !moderador) {
    res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
    return;
  }
  if (!moderador && atual.estado !== 'rascunho' && atual.estado !== 'pendente') {
    res.status(409).json({
      error: `O artigo está "${atual.estado}" e já não pode ser apagado pelo autor.`,
    });
    return;
  }

  db.prepare('delete from news_article where id = ?').run(atual.id);
  res.json({ ok: true });
});

// ---------- Aprovar / rejeitar (só moderador ou gestor) ----------
const moderar = requireRole('moderador_comunidade', 'gestor');

function mudarEstado(
  req: Request,
  res: Response,
  novo: 'publicado' | 'rejeitado',
  acao: string
) {
  const artigo = db
    .prepare('select id, estado, autor_id, titulo from news_article where id = ?')
    .get(req.params.id) as
    | { id: string; estado: string; autor_id: string | null; titulo: string }
    | undefined;

  if (!artigo) {
    res.status(404).json({ error: 'Artigo não encontrado.' });
    return;
  }
  if (artigo.estado !== 'pendente') {
    res.status(409).json({
      error: `O artigo está "${artigo.estado}" e não pode ser ${acao}.`,
    });
    return;
  }

  db.prepare(
    `update news_article
        set estado = ?,
            publicado_em = case when ? = 'publicado' then coalesce(publicado_em, datetime('now')) else publicado_em end
      where id = ?`
  ).run(novo, novo, artigo.id);

  notificar(
    artigo.autor_id,
    'artigo',
    novo === 'publicado' ? `O teu artigo "${artigo.titulo}" foi publicado` : `O teu artigo "${artigo.titulo}" foi rejeitado`,
    novo === 'publicado'
      ? 'Já aparece no Mundo em Movimento.'
      : 'Podes rever o texto e enviar um artigo novo.',
    '/mundo-em-movimento'
  );
  res.json({ data: lerArtigo(artigo.id) });
}

newsRouter.post('/:id/approve', moderar, (req, res) => {
  mudarEstado(req, res, 'publicado', 'aprovado');
});

newsRouter.post('/:id/reject', moderar, (req, res) => {
  mudarEstado(req, res, 'rejeitado', 'rejeitado');
});
