import { Router, type Request } from 'express';
import crypto from 'node:crypto';
import { db } from './db';
import { currentUser, requireAuth, requireRole, type SessionUser } from './auth';
import { lerSetting } from './settings';
import { notificar } from './shared';

type AuthRequest = Request & { user?: SessionUser };

const TEMAS = [
  'ambiente',
  'educacao',
  'cultura',
  'tecnologia',
  'saude',
  'direitos_humanos',
  'empreendedorismo',
  'outros',
] as const;

const TEMA_ALIAS: Record<string, string> = {
  'direitos-humanos': 'direitos_humanos',
  direito_humanos: 'direitos_humanos',
  direitos_humanos: 'direitos_humanos',
  outro: 'outros',
};

const clean = (value: unknown, max = 200) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const slugify = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'comunidade';

const normalizarTema = (value: unknown): string | null => {
  const raw = clean(value, 40).toLowerCase();
  const tema = TEMA_ALIAS[raw] ?? raw;
  return (TEMAS as readonly string[]).includes(tema) ? tema : null;
};

const SELECT_COMMUNITY = `
  select c.id, c.nome, c.slug, c.tema, c.descricao, c.pais_id, c.estado,
         c.criador_id, c.criado_em, c.atualizado_em,
         p.nome as criador_nome,
         t.nome as pais_nome, t.slug as pais_slug, t.iso2 as pais_iso2,
         t.bandeira_url as pais_bandeira,
         (select count(*) from community_member m where m.comunidade_id = c.id) as membros,
         exists(
           select 1 from community_member m2
            where m2.comunidade_id = c.id and m2.perfil_id = @user
         ) as sou_membro
    from community c
    join profile p on p.id = c.criador_id
    left join territory t on t.id = c.pais_id
`;

function lerComunidade(id: string, userId: string): Record<string, unknown> | null {
  const row = db
    .prepare(`${SELECT_COMMUNITY} where c.id = @id`)
    .get({ id, user: userId }) as Record<string, unknown> | undefined;
  return row ?? null;
}

function utilizador(req: Request): SessionUser | null {
  return (req as AuthRequest).user ?? null;
}

function gerarSlug(nome: string): string {
  const base = slugify(nome);
  let slug = base;
  let n = 1;
  while (db.prepare('select id from community where slug = ?').get(slug)) {
    slug = `${base}-${n++}`;
  }
  return slug;
}

type TipoAtividade = 'criada' | 'entrou' | 'saiu' | 'aprovada' | 'rejeitada';

function registarAtividade(comunidadeId: string, perfilId: string | null, tipo: TipoAtividade) {
  db.prepare(
    'insert into community_activity (comunidade_id, perfil_id, tipo) values (?, ?, ?)'
  ).run(comunidadeId, perfilId, tipo);
}

function criarComunidade(dados: {
  nome: string;
  tema: string;
  descricao: string;
  paisId: string | null;
  estado: 'pendente' | 'publicado';
  criadorId: string;
}): string {
  const id = crypto.randomUUID();
  db.prepare(
    `insert into community (id, nome, slug, tema, descricao, pais_id, estado, criador_id)
     values (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    dados.nome,
    gerarSlug(dados.nome),
    dados.tema,
    dados.descricao,
    dados.paisId,
    dados.estado,
    dados.criadorId
  );
  db.prepare(
    `insert into community_member (comunidade_id, perfil_id, papel_interno)
     values (?, ?, 'moderador')`
  ).run(id, dados.criadorId);
  registarAtividade(id, dados.criadorId, 'criada');
  return id;
}

export const communitiesRouter = Router();

// ---------- Listar comunidades ----------
// Por omissão devolve só as publicadas. Moderadores e gestores podem pedir
// ?estado=pendente|rejeitado|arquivado|rascunho para ver a fila de moderação.
communitiesRouter.get('/', (req, res) => {
  const user = currentUser(req);
  const estadoPedido = typeof req.query.estado === 'string' ? req.query.estado.trim() : '';
  const estados = ['rascunho', 'pendente', 'publicado', 'arquivado', 'rejeitado'];
  let estado = estadoPedido || 'publicado';

  if (!estados.includes(estado)) {
    res.status(400).json({ error: 'Estado inválido.' });
    return;
  }
  if (estado === 'todos') estado = 'publicado';
  if (estado !== 'publicado') {
    if (!user) {
      res.status(401).json({ error: 'Precisas de entrar para ver estas comunidades.' });
      return;
    }
    if (user.papel !== 'moderador_comunidade' && user.papel !== 'gestor') {
      res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
      return;
    }
  }

  const where: string[] = ['c.estado = @estado'];
  const params: Record<string, unknown> = { estado, user: user?.id ?? '' };

  const tema = normalizarTema(req.query.tema);
  if (req.query.tema && tema) {
    where.push('c.tema = @tema');
    params.tema = tema;
  }

  const pais = typeof req.query.pais === 'string' ? req.query.pais.trim() : '';
  if (pais) {
    where.push('(t.slug = @pais or lower(t.iso2) = lower(@pais))');
    params.pais = pais;
  }

  const rows = db
    .prepare(`${SELECT_COMMUNITY} where ${where.join(' and ')} order by c.criado_em desc`)
    .all(params);

  res.json({ data: rows });
});

// ---------- Criar comunidade (fica pendente de aprovação) ----------
communitiesRouter.post('/', requireAuth, (req, res) => {
  const user = utilizador(req)!;
  const nome = clean(req.body?.nome, 80);
  const tema = normalizarTema(req.body?.tema);
  const descricao = clean(req.body?.descricao, 2000);

  if (nome.length < 2) {
    res.status(400).json({ error: 'Escreve o nome da comunidade.' });
    return;
  }
  if (!tema) {
    res.status(400).json({ error: 'Escolhe um tema válido para a comunidade.' });
    return;
  }

  // País é opcional. Aceita id, slug ou código ISO2.
  let paisId: string | null = null;
  const paisIdInput = clean(req.body?.pais_id, 80);
  const paisSlug = clean(req.body?.pais_slug, 80);
  const paisIso2 = clean(req.body?.pais_iso2, 4);
  if (paisIdInput || paisSlug || paisIso2) {
    const pais = db
      .prepare(
        `select id from territory
          where kind = 'pais'
            and (id = @id or slug = @slug or lower(iso2) = lower(@iso2))`
      )
      .get({
        id: paisIdInput || '__',
        slug: paisSlug || '__',
        iso2: paisIso2 || '__',
      }) as { id: string } | undefined;
    if (!pais) {
      res.status(400).json({ error: 'País não encontrado.' });
      return;
    }
    paisId = pais.id;
  }

  const id = criarComunidade({
    nome,
    tema,
    descricao,
    paisId,
    estado: lerSetting('exigir_aprovacao_comunidades') === '0' ? 'publicado' : 'pendente',
    criadorId: user.id,
  });

  res.status(201).json({ data: lerComunidade(id, user.id) });
});

// ---------- Juntar-se por país (usado no botão "Aderir à Comunidade de X") ----------
communitiesRouter.post('/join', requireAuth, (req, res) => {
  const user = utilizador(req)!;
  const paisSlug = clean(req.body?.pais_slug, 80);
  const paisIso2 = clean(req.body?.pais_iso2, 4);
  const paisId = clean(req.body?.pais_id, 80);

  if (!paisSlug && !paisIso2 && !paisId) {
    res.status(400).json({ error: 'Indica a comunidade ou o país.' });
    return;
  }

  const pais = db
    .prepare(
      `select id, nome from territory
        where kind = 'pais'
          and (id = @id or slug = @slug or lower(iso2) = lower(@iso2))`
    )
    .get({ id: paisId || '__', slug: paisSlug || '__', iso2: paisIso2 || '__' }) as
    | { id: string; nome: string }
    | undefined;

  if (!pais) {
    res.status(404).json({ error: 'País não encontrado.' });
    return;
  }

  let comunidade = db
    .prepare(
      `select id from community
        where pais_id = ? and estado = 'publicado'
        order by criado_em limit 1`
    )
    .get(pais.id) as { id: string } | undefined;
  let criada = false;

  if (!comunidade) {
    // Ainda não há comunidade publicada neste país: cria a comunidade geral do país.
    const id = db.transaction(() =>
      criarComunidade({
        nome: `Comunidade de ${pais.nome}`,
        tema: 'outros',
        descricao: `Comunidade geral de cidadãos e iniciativas de ${pais.nome}.`,
        paisId: pais.id,
        estado: 'publicado',
        criadorId: user.id,
      })
    )();
    comunidade = { id };
    criada = true;
  }

  const existente = db
    .prepare('select id from community_member where comunidade_id = ? and perfil_id = ?')
    .get(comunidade.id, user.id);

  if (!existente) {
    db.prepare(
      `insert into community_member (comunidade_id, perfil_id, papel_interno)
       values (?, ?, 'membro')`
    ).run(comunidade.id, user.id);
    registarAtividade(comunidade.id, user.id, 'entrou');
  }

  res.status(existente ? 200 : 201).json({
    ok: true,
    ja_membro: Boolean(existente),
    criada,
    community: lerComunidade(comunidade.id, user.id),
  });
});

// ---------- Juntar-se a uma comunidade ----------
communitiesRouter.post('/:id/join', requireAuth, (req, res) => {
  const user = utilizador(req)!;
  const comunidade = db
    .prepare('select id, estado from community where id = ?')
    .get(req.params.id) as { id: string; estado: string } | undefined;

  if (!comunidade) {
    res.status(404).json({ error: 'Comunidade não encontrada.' });
    return;
  }
  if (comunidade.estado !== 'publicado') {
    res.status(409).json({ error: 'Esta comunidade ainda não está publicada.' });
    return;
  }

  const existente = db
    .prepare('select id from community_member where comunidade_id = ? and perfil_id = ?')
    .get(comunidade.id, user.id);
  if (existente) {
    res.status(409).json({ error: 'Já és membro desta comunidade.' });
    return;
  }

  db.prepare(
    `insert into community_member (comunidade_id, perfil_id, papel_interno)
     values (?, ?, 'membro')`
  ).run(comunidade.id, user.id);
  registarAtividade(comunidade.id, user.id, 'entrou');

  res.status(201).json({ ok: true, community: lerComunidade(comunidade.id, user.id) });
});

// ---------- Sair de uma comunidade ----------
communitiesRouter.post('/:id/leave', requireAuth, (req, res) => {
  const user = utilizador(req)!;
  const comunidade = db
    .prepare('select id, criador_id from community where id = ?')
    .get(req.params.id) as { id: string; criador_id: string } | undefined;

  if (!comunidade) {
    res.status(404).json({ error: 'Comunidade não encontrada.' });
    return;
  }
  if (comunidade.criador_id === user.id) {
    res.status(400).json({ error: 'O criador não pode sair da própria comunidade.' });
    return;
  }

  const resultado = db
    .prepare('delete from community_member where comunidade_id = ? and perfil_id = ?')
    .run(comunidade.id, user.id);

  if (resultado.changes === 0) {
    res.status(404).json({ error: 'Não és membro desta comunidade.' });
    return;
  }

  registarAtividade(comunidade.id, user.id, 'saiu');
  res.json({ ok: true, community: lerComunidade(comunidade.id, user.id) });
});

// ---------- Aprovar / rejeitar (só moderador ou gestor) ----------
const podeModerar = requireRole('moderador_comunidade', 'gestor');

communitiesRouter.post('/:id/approve', podeModerar, (req, res) => {
  const user = utilizador(req)!;
  const comunidade = db
    .prepare('select id, nome, estado, criador_id from community where id = ?')
    .get(req.params.id) as
    | { id: string; nome: string; estado: string; criador_id: string }
    | undefined;

  if (!comunidade) {
    res.status(404).json({ error: 'Comunidade não encontrada.' });
    return;
  }
  if (comunidade.estado !== 'pendente') {
    res.status(409).json({
      error: `A comunidade está "${comunidade.estado}" e não pode ser aprovada.`,
    });
    return;
  }

  db.prepare(
    `update community set estado = 'publicado', atualizado_em = datetime('now') where id = ?`
  ).run(comunidade.id);
  registarAtividade(comunidade.id, user.id, 'aprovada');
  notificar(
    comunidade.criador_id,
    'comunidade',
    `A comunidade "${comunidade.nome}" foi aprovada`,
    'Já aparece na lista pública de comunidades.',
    '/comunidade'
  );

  res.json({ data: lerComunidade(comunidade.id, user.id) });
});

communitiesRouter.post('/:id/reject', podeModerar, (req, res) => {
  const user = utilizador(req)!;
  const comunidade = db
    .prepare('select id, nome, estado, criador_id from community where id = ?')
    .get(req.params.id) as
    | { id: string; nome: string; estado: string; criador_id: string }
    | undefined;

  if (!comunidade) {
    res.status(404).json({ error: 'Comunidade não encontrada.' });
    return;
  }
  if (comunidade.estado !== 'pendente') {
    res.status(409).json({
      error: `A comunidade está "${comunidade.estado}" e não pode ser rejeitada.`,
    });
    return;
  }

  db.prepare(
    `update community set estado = 'rejeitado', atualizado_em = datetime('now') where id = ?`
  ).run(comunidade.id);
  registarAtividade(comunidade.id, user.id, 'rejeitada');
  notificar(
    comunidade.criador_id,
    'comunidade',
    `A comunidade "${comunidade.nome}" foi rejeitada`,
    'Podes ajustar a proposta e enviar de novo.',
    '/comunidade'
  );

  res.json({ data: lerComunidade(comunidade.id, user.id) });
});

// ---------- Histórico de atividades de uma comunidade ----------
communitiesRouter.get('/:id/activities', (req, res) => {
  const user = currentUser(req);
  const comunidade = db
    .prepare('select id, estado from community where id = ?')
    .get(req.params.id) as { id: string; estado: string } | undefined;

  if (!comunidade) {
    res.status(404).json({ error: 'Comunidade não encontrada.' });
    return;
  }

  if (comunidade.estado !== 'publicado') {
    if (!user) {
      res.status(401).json({ error: 'Precisas de entrar para ver este histórico.' });
      return;
    }
    const podeVer = user.papel === 'moderador_comunidade' || user.papel === 'gestor';
    if (!podeVer) {
      res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
      return;
    }
  }

  const rows = db
    .prepare(
      `select a.id, a.comunidade_id, a.perfil_id, a.tipo, a.criado_em,
              p.nome as perfil_nome
         from community_activity a
         left join profile p on p.id = a.perfil_id
        where a.comunidade_id = ?
        order by a.criado_em desc, a.rowid desc
        limit 50`
    )
    .all(comunidade.id);

  res.json({ data: rows });
});
