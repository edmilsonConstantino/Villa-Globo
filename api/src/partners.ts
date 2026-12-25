import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from './db';
import { requireAuth, requireRole } from './auth';
import { clean, lerTerritorio, slugify, temTerritorio } from './shared';

function gerarSlug(nome: string, ignorarId = ''): string {
  const base = slugify(nome, 'parceiro');
  let slug = base;
  let n = 1;
  while (
    db.prepare('select id from partner where slug = ? and id <> ?').get(slug, ignorarId)
  ) {
    slug = `${base}-${n++}`;
  }
  return slug;
}

const SELECT_PARTNER = `
  select p.id, p.nome, p.slug, p.tipo, p.pais_id, p.logo_url, p.website,
         p.descricao, p.criado_em,
         t.nome as pais_nome, t.slug as pais_slug, t.iso2 as pais_iso2,
         t.bandeira_url as pais_bandeira, t.regiao as pais_regiao,
         (select count(*) from partnership pa where pa.parceiro_id = p.id) as aliancas
    from partner p
    left join territory t on t.id = p.pais_id
`;

function lerParceiro(idOuSlug: string): Record<string, unknown> | null {
  const row = db
    .prepare(`${SELECT_PARTNER} where p.id = ? or p.slug = ?`)
    .get(idOuSlug, idOuSlug) as Record<string, unknown> | undefined;
  if (!row) return null;
  const projetos = db
    .prepare(
      `select pa.id as alianca_id, pa.tipo as alianca_tipo,
              pr.id, pr.nome, pr.tema, pr.estado, pr.descricao,
              t.nome as territorio_nome, t.iso2 as territorio_iso2,
              t.bandeira_url as territorio_bandeira
         from partnership pa
         join project pr on pr.id = pa.projeto_id
         left join territory t on t.id = coalesce(pr.pais_id, pr.territorio_id)
        where pa.parceiro_id = ?
        order by pr.nome`
    )
    .all(row.id);
  return { ...row, projetos };
}

const SELECT_PARTNERSHIP = `
  select pa.id, pa.parceiro_id, pa.projeto_id, pa.tipo,
         p.nome as parceiro_nome, p.slug as parceiro_slug, p.tipo as parceiro_tipo,
         p.logo_url as parceiro_logo, p.website as parceiro_website,
         pr.nome as projeto_nome, pr.tema as projeto_tema, pr.estado as projeto_estado,
         t.nome as territorio_nome, t.iso2 as territorio_iso2,
         t.bandeira_url as territorio_bandeira
    from partnership pa
    join partner p on p.id = pa.parceiro_id
    join project pr on pr.id = pa.projeto_id
    left join territory t on t.id = coalesce(pr.pais_id, pr.territorio_id)
`;

const podeGerir = requireRole('moderador_comunidade', 'gestor', 'parceiro');
const podeApagarParceiro = requireRole('moderador_comunidade', 'gestor');

export const partnersRouter = Router();

// ---------- Listar parceiros ----------
partnersRouter.get('/', (req, res) => {
  const where: string[] = [];
  const params: Record<string, unknown> = {};

  const tipo = clean(req.query.tipo, 80);
  if (tipo) {
    where.push('p.tipo = @tipo');
    params.tipo = tipo;
  }
  const pais = typeof req.query.pais === 'string' ? req.query.pais.trim() : '';
  if (pais) {
    where.push('(t.slug = @pais or lower(t.iso2) = lower(@pais))');
    params.pais = pais;
  }
  const q = clean(req.query.q, 80);
  if (q) {
    where.push('p.nome like @q');
    params.q = `%${q}%`;
  }

  const rows = db
    .prepare(
      `${SELECT_PARTNER}
        ${where.length ? `where ${where.join(' and ')}` : ''}
        order by p.nome collate nocase`
    )
    .all(params);
  res.json({ data: rows });
});

// ---------- Criar parceiro ----------
partnersRouter.post('/', requireAuth, podeGerir, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const nome = clean(body.nome ?? body.name, 140);
  if (nome.length < 2) {
    res.status(400).json({ error: 'Escreve o nome do parceiro.' });
    return;
  }

  const territorio = lerTerritorio(body, 'País não encontrado.');
  if ('error' in territorio) {
    res.status(400).json({ error: territorio.error });
    return;
  }

  const id = crypto.randomUUID();
  db.prepare(
    `insert into partner (id, nome, slug, tipo, pais_id, logo_url, website, descricao)
     values (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    nome,
    gerarSlug(nome),
    clean(body.tipo, 80) || null,
    territorio.id,
    clean(body.logo_url, 500) || null,
    clean(body.website, 300) || null,
    clean(body.descricao, 2000) || null
  );

  res.status(201).json({ data: lerParceiro(id) });
});

// ---------- Ver um parceiro (com projetos em aliança) ----------
partnersRouter.get('/:id', (req, res) => {
  const parceiro = lerParceiro(req.params.id);
  if (!parceiro) {
    res.status(404).json({ error: 'Parceiro não encontrado.' });
    return;
  }
  res.json({ data: parceiro });
});

// ---------- Editar parceiro ----------
partnersRouter.patch('/:id', requireAuth, podeGerir, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const atual = db.prepare('select id, nome from partner where id = ?').get(req.params.id) as
    | { id: string; nome: string }
    | undefined;
  if (!atual) {
    res.status(404).json({ error: 'Parceiro não encontrado.' });
    return;
  }

  const sets: string[] = [];
  const params: Record<string, unknown> = { id: atual.id };

  if (body.nome !== undefined || body.name !== undefined) {
    const nome = clean(body.nome ?? body.name, 140);
    if (nome.length < 2) {
      res.status(400).json({ error: 'Escreve o nome do parceiro.' });
      return;
    }
    sets.push('nome = @nome');
    params.nome = nome;
    if (nome !== atual.nome) {
      sets.push('slug = @slug');
      params.slug = gerarSlug(nome, atual.id);
    }
  }
  if (body.tipo !== undefined) {
    sets.push('tipo = @tipo');
    params.tipo = clean(body.tipo, 80) || null;
  }
  if (body.logo_url !== undefined) {
    sets.push('logo_url = @logo_url');
    params.logo_url = clean(body.logo_url, 500) || null;
  }
  if (body.website !== undefined) {
    sets.push('website = @website');
    params.website = clean(body.website, 300) || null;
  }
  if (body.descricao !== undefined) {
    sets.push('descricao = @descricao');
    params.descricao = clean(body.descricao, 2000) || null;
  }
  if (temTerritorio(body)) {
    const territorio = lerTerritorio(body, 'País não encontrado.');
    if ('error' in territorio) {
      res.status(400).json({ error: territorio.error });
      return;
    }
    sets.push('pais_id = @pais_id');
    params.pais_id = territorio.id;
  }

  if (sets.length === 0) {
    res.json({ data: lerParceiro(atual.id) });
    return;
  }

  db.prepare(`update partner set ${sets.join(', ')} where id = @id`).run(params);
  res.json({ data: lerParceiro(atual.id) });
});

// ---------- Apagar parceiro (só moderador ou gestor) ----------
partnersRouter.delete('/:id', requireAuth, podeApagarParceiro, (req, res) => {
  const resultado = db.prepare('delete from partner where id = ?').run(req.params.id);
  if (resultado.changes === 0) {
    res.status(404).json({ error: 'Parceiro não encontrado.' });
    return;
  }
  res.json({ ok: true });
});

// ---------- Alianças com projetos ----------
export const partnershipsRouter = Router();

partnershipsRouter.get('/', (req, res) => {
  const where: string[] = [];
  const params: Record<string, unknown> = {};

  const parceiro = clean(req.query.parceiro, 80);
  if (parceiro) {
    where.push('(pa.parceiro_id = @parceiro or p.slug = @parceiro)');
    params.parceiro = parceiro;
  }
  const projeto = clean(req.query.projeto, 80);
  if (projeto) {
    where.push('pa.projeto_id = @projeto');
    params.projeto = projeto;
  }

  const rows = db
    .prepare(
      `${SELECT_PARTNERSHIP}
        ${where.length ? `where ${where.join(' and ')}` : ''}
        order by p.nome collate nocase, pr.nome collate nocase`
    )
    .all(params);
  res.json({ data: rows });
});

partnershipsRouter.post('/', requireAuth, podeGerir, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const parceiroId = clean(body.parceiro_id, 80) || clean(body.partner_id, 80);
  const parceiroSlug = clean(body.parceiro_slug, 80);
  const projetoId = clean(body.projeto_id, 80) || clean(body.project_id, 80);
  const tipo = clean(body.tipo, 80) || null;

  if (!projetoId) {
    res.status(400).json({ error: 'Escolhe o projeto da aliança.' });
    return;
  }
  if (!parceiroId && !parceiroSlug) {
    res.status(400).json({ error: 'Escolhe o parceiro da aliança.' });
    return;
  }

  const parceiro = db
    .prepare('select id from partner where id = ? or slug = ?')
    .get(parceiroId || '__', parceiroSlug || '__') as { id: string } | undefined;
  if (!parceiro) {
    res.status(404).json({ error: 'Parceiro não encontrado.' });
    return;
  }
  const projeto = db.prepare('select id from project where id = ?').get(projetoId) as
    | { id: string }
    | undefined;
  if (!projeto) {
    res.status(404).json({ error: 'Projeto não encontrado.' });
    return;
  }

  const existente = db
    .prepare('select id from partnership where parceiro_id = ? and projeto_id = ?')
    .get(parceiro.id, projeto.id);
  if (existente) {
    res.status(409).json({ error: 'Esta aliança já existe.' });
    return;
  }

  const id = crypto.randomUUID();
  db.prepare(
    'insert into partnership (id, parceiro_id, projeto_id, tipo) values (?, ?, ?, ?)'
  ).run(id, parceiro.id, projeto.id, tipo);

  const alianca = db.prepare(`${SELECT_PARTNERSHIP} where pa.id = ?`).get(id);
  res.status(201).json({ data: alianca });
});

partnershipsRouter.delete('/:id', requireAuth, podeGerir, (req, res) => {
  const resultado = db.prepare('delete from partnership where id = ?').run(req.params.id);
  if (resultado.changes === 0) {
    res.status(404).json({ error: 'Aliança não encontrada.' });
    return;
  }
  res.json({ ok: true });
});
