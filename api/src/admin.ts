import { Router } from 'express';
import fs from 'node:fs';
import { backup, db, dbPath } from './db';
import { currentUser, requireRole } from './auth';
import { TEMAS, clean, notificar } from './shared';
import { SETTING_KEYS, lerSettings, type SettingKey } from './settings';

/** Rotas do Painel de Gestão. Só o gestor da plataforma entra aqui. */
export const adminRouter = Router();
adminRouter.use(requireRole('gestor'));

const contar = (sql: string, ...params: unknown[]) =>
  (db.prepare(sql).get(...params) as { n: number }).n;

const NOTIFICATION_SELECT = `
  select n.id, n.destino_id, p.nome as destino_nome, n.tipo, n.titulo, n.descricao,
         n.link, n.lida, n.criado_em
    from notification n
    left join profile p on p.id = n.destino_id
`;

const listarNotificacoes = (limit: number) =>
  db.prepare(`${NOTIFICATION_SELECT} order by n.criado_em desc, n.rowid desc limit ?`).all(limit);

// ---------- Visão geral (KPIs, por tema, atividade recente, notificações) ----------
adminRouter.get('/overview', (_req, res) => {
  const kpis = {
    utilizadores: contar('select count(*) as n from profile'),
    comunidades: contar('select count(*) as n from community'),
    comunidades_publicadas: contar("select count(*) as n from community where estado = 'publicado'"),
    comunidades_pendentes: contar("select count(*) as n from community where estado = 'pendente'"),
    projetos: contar('select count(*) as n from project'),
    projetos_publicados: contar("select count(*) as n from project where estado = 'publicado'"),
    projetos_pendentes: contar("select count(*) as n from project where estado = 'pendente'"),
    eventos: contar('select count(*) as n from event'),
    eventos_futuros: contar(
      "select count(*) as n from event where estado = 'publicado' and comeca_em >= datetime('now')"
    ),
    artigos: contar('select count(*) as n from news_article'),
    artigos_publicados: contar("select count(*) as n from news_article where estado = 'publicado'"),
    artigos_pendentes: contar("select count(*) as n from news_article where estado = 'pendente'"),
    parceiros: contar('select count(*) as n from partner'),
    aliancas: contar('select count(*) as n from partnership'),
    consultas: contar('select count(*) as n from inquiry'),
    votos: contar('select count(*) as n from inquiry_vote'),
    medicoes: contar('select count(*) as n from impact_metric'),
    valor_total: contar('select coalesce(sum(valor), 0) as n from impact_metric'),
  };

  const por_tema = TEMAS.map((tema) => ({
    tema,
    comunidades: contar(
      "select count(*) as n from community where tema = ? and estado = 'publicado'",
      tema
    ),
    projetos: contar(
      "select count(*) as n from project where tema = ? and estado = 'publicado'",
      tema
    ),
  }));

  const recentes = db
    .prepare(
      `select * from (
         select 'comunidade' as tipo, nome as titulo, estado as detalhe, criado_em from community
         union all select 'projeto', nome, estado, criado_em from project
         union all select 'artigo', titulo, estado, criado_em from news_article
         union all select 'evento', titulo, estado, criado_em from event
         union all select 'parceiro', nome, coalesce(tipo, 'parceiro'), criado_em from partner
         union all select 'utilizador', nome, papel, criado_em from profile
       ) order by criado_em desc limit 12`
    )
    .all();

  res.json({ data: { kpis, por_tema, recentes, notificacoes: listarNotificacoes(10) } });
});

// ---------- Utilizadores ----------
adminRouter.get('/users', (req, res) => {
  const where: string[] = [];
  const params: Record<string, unknown> = {};
  const papel = clean(req.query.papel, 40);
  if (papel) {
    where.push('p.papel = @papel');
    params.papel = papel;
  }
  const q = clean(req.query.q, 80);
  if (q) {
    where.push('(p.nome like @q or p.email like @q or p.handle like @q)');
    params.q = `%${q}%`;
  }
  const rows = db
    .prepare(
      `select p.id, p.nome, p.handle, p.email, p.papel, p.bio, p.criado_em,
              t.nome as pais_nome, t.iso2 as pais_iso2, t.bandeira_url as pais_bandeira,
              (select count(*) from community_member m where m.perfil_id = p.id) as comunidades,
              (select count(*) from project pr where pr.criador_id = p.id) as projetos
         from profile p
         left join territory t on t.id = p.pais_id
        ${where.length ? `where ${where.join(' and ')}` : ''}
        order by p.criado_em desc`
    )
    .all(params);
  res.json({ data: rows });
});

adminRouter.patch('/users/:id', (req, res) => {
  const papel = clean(req.body?.papel, 40);
  const papeis = ['cidadao', 'moderador_comunidade', 'parceiro', 'gestor'];
  if (!papeis.includes(papel)) {
    res.status(400).json({ error: 'Papel inválido.' });
    return;
  }
  const atual = db.prepare('select id, nome, papel from profile where id = ?').get(req.params.id) as
    | { id: string; nome: string; papel: string }
    | undefined;
  if (!atual) {
    res.status(404).json({ error: 'Utilizador não encontrado.' });
    return;
  }
  if (atual.id === currentUser(req)?.id && papel !== 'gestor') {
    res.status(409).json({ error: 'Não podes mudar o teu próprio papel.' });
    return;
  }
  db.prepare("update profile set papel = ?, atualizado_em = datetime('now') where id = ?").run(
    papel,
    atual.id
  );
  res.json({ data: { id: atual.id, nome: atual.nome, papel } });
});

// ---------- Territórios (edição da população e região) ----------
adminRouter.patch('/territories/:id', (req, res) => {
  const atual = db.prepare('select id from territory where id = ?').get(req.params.id) as
    | { id: string }
    | undefined;
  if (!atual) {
    res.status(404).json({ error: 'Território não encontrado.' });
    return;
  }
  const sets: string[] = [];
  const params: Record<string, unknown> = { id: atual.id };

  if (req.body?.populacao !== undefined) {
    if (req.body.populacao === null || req.body.populacao === '') {
      sets.push('populacao = null');
    } else {
      const n = Number(req.body.populacao);
      if (!Number.isFinite(n) || n < 0) {
        res.status(400).json({ error: 'A população tem de ser um número igual ou maior que zero.' });
        return;
      }
      sets.push('populacao = @populacao');
      params.populacao = Math.floor(n);
    }
  }
  if (req.body?.regiao !== undefined) {
    sets.push('regiao = @regiao');
    params.regiao = clean(req.body.regiao, 80) || null;
  }
  if (sets.length > 0) {
    sets.push("atualizado_em = datetime('now')");
    db.prepare(`update territory set ${sets.join(', ')} where id = @id`).run(params);
  }
  res.json({ data: db.prepare('select * from territory where id = ?').get(atual.id) });
});

// ---------- Notificações ----------
adminRouter.get('/notifications', (_req, res) => {
  res.json({ data: listarNotificacoes(50) });
});

adminRouter.post('/notifications', (req, res) => {
  const destinoId = clean(req.body?.destino_id, 80);
  const titulo = clean(req.body?.titulo, 160);
  const descricao = clean(req.body?.descricao, 1000);
  if (!destinoId) {
    res.status(400).json({ error: 'Escolhe o destinatário.' });
    return;
  }
  if (titulo.length < 2) {
    res.status(400).json({ error: 'Escreve o título da notificação.' });
    return;
  }
  const destino = db.prepare('select id from profile where id = ?').get(destinoId) as
    | { id: string }
    | undefined;
  if (!destino) {
    res.status(404).json({ error: 'Utilizador não encontrado.' });
    return;
  }
  notificar(destino.id, 'admin', titulo, descricao || titulo, clean(req.body?.link, 300) || null);
  const criada = db
    .prepare(`${NOTIFICATION_SELECT} where n.rowid = last_insert_rowid()`)
    .get();
  res.status(201).json({ data: criada });
});

// ---------- Relatórios (linhas para exportar em CSV) ----------
const REPORTS: Record<string, string> = {
  territorios: `select t.nome, t.kind, t.iso2, t.regiao, t.populacao, t.slug
                  from territory t order by t.nome`,
  utilizadores: `select p.nome, p.email, p.handle, p.papel, t.nome as pais, p.criado_em
                   from profile p left join territory t on t.id = p.pais_id
                  order by p.criado_em desc`,
  comunidades: `select c.nome, c.tema, c.estado, t.nome as pais, p.nome as criador,
                       (select count(*) from community_member m where m.comunidade_id = c.id) as membros,
                       c.criado_em
                  from community c
                  left join territory t on t.id = c.pais_id
                  left join profile p on p.id = c.criador_id
                 order by c.criado_em desc`,
  projetos: `select p.nome, p.tema, p.estado, t.nome as territorio, p.objetivo, p.progresso,
                    p.orcamento,
                    (select count(*) from impact_metric m where m.projeto_id = p.id) as medicoes,
                    (select coalesce(sum(m.valor), 0) from impact_metric m where m.projeto_id = p.id) as valor_total,
                    p.criado_em
               from project p
               left join territory t on t.id = coalesce(p.pais_id, p.territorio_id)
              order by p.criado_em desc`,
  eventos: `select e.titulo, e.estado, e.comeca_em, e.termina_em, e.local, e.online_url,
                   t.nome as territorio,
                   (select count(*) from event_attendance a
                     where a.evento_id = e.id and a.estado in ('inscrito','compareceu')) as inscritos,
                   e.criado_em
              from event e left join territory t on t.id = e.territorio_id
             order by e.comeca_em desc`,
  noticias: `select n.titulo, n.tema, n.estado, n.publicado_em, t.nome as territorio,
                    u.nome as autor, n.criado_em
               from news_article n
               left join territory t on t.id = n.territorio_id
               left join profile u on u.id = n.autor_id
              order by n.criado_em desc`,
  parceiros: `select p.nome, p.tipo, t.nome as pais, p.website,
                     (select count(*) from partnership pa where pa.parceiro_id = p.id) as aliancas,
                     p.criado_em
                from partner p left join territory t on t.id = p.pais_id
               order by p.nome`,
  aliancas: `select pa.tipo, p.nome as parceiro, pr.nome as projeto, pr.tema,
                    pr.estado
               from partnership pa
               join partner p on p.id = pa.parceiro_id
               join project pr on pr.id = pa.projeto_id
              order by p.nome`,
  consultas: `select i.pergunta, i.estado, i.abre_em, i.fecha_em,
                     (select count(*) from inquiry_vote v where v.consulta_id = i.id) as votos
                from inquiry i order by i.criado_em desc`,
};

adminRouter.get('/reports/:tipo', (req, res) => {
  const sql = REPORTS[req.params.tipo];
  if (!sql) {
    res.status(404).json({ error: 'Relatório desconhecido.' });
    return;
  }
  res.json({ data: db.prepare(sql).all() });
});

// ---------- Recursos e infraestrutura ----------
adminRouter.get('/system', (_req, res) => {
  let dbTamanho = 0;
  // Com WAL, parte dos dados está no ficheiro -wal ao lado da base.
  for (const ficheiro of [dbPath, `${dbPath}-wal`]) {
    try {
      dbTamanho += fs.statSync(ficheiro).size;
    } catch {
      /* ficheiro ainda não existe */
    }
  }
  const tabelas = (
    db
      .prepare(
        "select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name"
      )
      .all() as { name: string }[]
  ).map(({ name }) => ({
    nome: name,
    linhas: contar(`select count(*) as n from "${name.replace(/"/g, '""')}"`),
  }));
  const memoria = process.memoryUsage();
  const mb = (bytes: number) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

  res.json({
    data: {
      versao_node: process.version,
      uptime_segundos: Math.round(process.uptime()),
      memoria_mb: {
        rss: mb(memoria.rss),
        heap_usado: mb(memoria.heapUsed),
        heap_total: mb(memoria.heapTotal),
      },
      db_caminho: dbPath,
      db_tamanho_bytes: dbTamanho,
      schema_version: db.pragma('user_version', { simple: true }),
      tabelas,
    },
  });
});

adminRouter.post('/backup', (_req, res) => {
  res.json({ ok: true, file: backup() });
});

// ---------- Configurações da plataforma ----------
adminRouter.get('/settings', (_req, res) => {
  res.json({ data: lerSettings() });
});

adminRouter.put('/settings', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const valores: Partial<Record<SettingKey, string>> = {};

  for (const chave of SETTING_KEYS) {
    if (body[chave] === undefined) continue;
    let valor: string;
    if (chave === 'permitir_registo' || chave === 'exigir_aprovacao_comunidades') {
      const raw = body[chave];
      valor = raw === true || raw === '1' || raw === 1 || raw === 'true' ? '1' : '0';
    } else if (chave === 'nome_plataforma') {
      valor = clean(body[chave], 120);
      if (valor.length < 2) {
        res.status(400).json({ error: 'O nome da plataforma é demasiado curto.' });
        return;
      }
    } else {
      valor = clean(body[chave], 160);
    }
    valores[chave] = valor;
  }

  const guardar = db.transaction(() => {
    for (const [chave, valor] of Object.entries(valores)) {
      if (valor === undefined) continue;
      db.prepare(
        `insert into setting (chave, valor, atualizado_em) values (?, ?, datetime('now'))
         on conflict(chave) do update set valor = excluded.valor, atualizado_em = datetime('now')`
      ).run(chave, valor);
    }
  });
  guardar();

  res.json({ data: lerSettings() });
});
