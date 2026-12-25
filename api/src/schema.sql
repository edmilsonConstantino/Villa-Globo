-- ============================================================
-- VILA GLOBO · Base de dados SQLite (v1)
-- Adaptado de vila/supabase/schema/0001_schema_inicial.sql
-- Diferenças: sem ENUM (usa CHECK), sem RLS (a segurança vive na API),
-- ids em texto gerados por lower(hex(randomblob(16))).
-- ============================================================

-- ---------- TERRITÓRIO (hierarquia auto-referenciada) ----------
create table territory (
  id            text primary key default (lower(hex(randomblob(16)))),
  kind          text not null check (kind in ('mundo','pais','regiao','territorio','municipio','freguesia')),
  parent_id     text references territory(id) on delete cascade,
  nome          text not null,
  slug          text not null unique,
  iso2          text,                 -- só para kind='pais'
  bandeira_url  text,
  populacao     integer,
  lat           real,
  lng           real,
  regiao        text,                 -- continente para os filtros (ex.: 'Europa')
  criado_em     text not null default (datetime('now')),
  atualizado_em text not null default (datetime('now')),
  check (kind <> 'mundo' or parent_id is null)
);
create index territory_parent_idx on territory(parent_id);
create index territory_kind_idx   on territory(kind);

-- ---------- PERFIL ----------
create table profile (
  id            text primary key default (lower(hex(randomblob(16)))),
  email         text unique,
  nome          text not null,
  handle        text not null unique,
  papel         text not null default 'cidadao' check (papel in ('cidadao','moderador_comunidade','parceiro','gestor')),
  pais_id       text references territory(id),
  bio           text,
  avatar_url    text,
  criado_em     text not null default (datetime('now')),
  atualizado_em text not null default (datetime('now'))
);

-- Credenciais separadas do perfil público
create table credential (
  perfil_id     text primary key references profile(id) on delete cascade,
  password_hash text not null,
  criado_em     text not null default (datetime('now'))
);

-- Sessões (cookie httpOnly guarda o token; aqui guarda-se o hash)
create table session (
  id         text primary key default (lower(hex(randomblob(16)))),
  perfil_id  text not null references profile(id) on delete cascade,
  token_hash text not null unique,
  expira_em  text not null,
  criado_em  text not null default (datetime('now'))
);
create index session_perfil_idx on session(perfil_id);

-- ---------- COMUNIDADES ----------
create table community (
  id            text primary key default (lower(hex(randomblob(16)))),
  nome          text not null,
  slug          text not null unique,
  tema          text not null check (tema in ('ambiente','educacao','cultura','tecnologia','saude','direitos_humanos','empreendedorismo','outros')),
  descricao     text,
  pais_id       text references territory(id),
  estado        text not null default 'pendente' check (estado in ('rascunho','pendente','publicado','arquivado','rejeitado')),
  criador_id    text not null references profile(id),
  criado_em     text not null default (datetime('now')),
  atualizado_em text not null default (datetime('now'))
);
create index community_estado_idx on community(estado);
create index community_pais_idx   on community(pais_id);

create table community_member (
  id            text primary key default (lower(hex(randomblob(16)))),
  comunidade_id text not null references community(id) on delete cascade,
  perfil_id     text not null references profile(id) on delete cascade,
  papel_interno text not null default 'membro' check (papel_interno in ('membro','moderador')),
  entrou_em     text not null default (datetime('now')),
  unique (comunidade_id, perfil_id)
);

-- ---------- PROJETOS E IMPACTO ----------
create table project (
  id            text primary key default (lower(hex(randomblob(16)))),
  nome          text not null,
  tema          text not null check (tema in ('ambiente','educacao','cultura','tecnologia','saude','direitos_humanos','empreendedorismo','outros')),
  territorio_id text references territory(id),
  descricao     text,
  objetivo      real,
  progresso     real not null default 0,
  orcamento     real,
  estado        text not null default 'pendente' check (estado in ('rascunho','pendente','publicado','arquivado','rejeitado')),
  criador_id    text references profile(id),
  pais_id       text references territory(id),
  criado_em     text not null default (datetime('now')),
  atualizado_em text not null default (datetime('now'))
);
create index project_estado_idx on project(estado);
create index project_tema_idx   on project(tema);

create table impact_metric (
  id            text primary key default (lower(hex(randomblob(16)))),
  projeto_id    text references project(id) on delete cascade,
  territorio_id text references territory(id),
  nome          text not null,
  valor         real not null,
  unidade       text,
  medicao_data  text not null default (date('now')),
  criado_em     text not null default (datetime('now'))
);

-- ---------- CONTEÚDO EDITORIAL ----------
create table news_article (
  id            text primary key default (lower(hex(randomblob(16)))),
  titulo        text not null,
  resumo        text,
  corpo         text,
  autor_id      text references profile(id),
  tema          text check (tema in ('ambiente','educacao','cultura','tecnologia','saude','direitos_humanos','empreendedorismo','outros')),
  territorio_id text references territory(id),
  estado        text not null default 'rascunho' check (estado in ('rascunho','pendente','publicado','arquivado','rejeitado')),
  publicado_em  text,
  criado_em     text not null default (datetime('now'))
);

create table event (
  id               text primary key default (lower(hex(randomblob(16)))),
  titulo           text not null,
  descricao        text,
  comeca_em        text not null,
  termina_em       text,
  local            text,
  territorio_id    text references territory(id),
  online_url       text,
  inscricao_params text,            -- JSON
  estado           text not null default 'publicado' check (estado in ('rascunho','pendente','publicado','arquivado','rejeitado')),
  criado_em        text not null default (datetime('now'))
);

create table event_attendance (
  id        text primary key default (lower(hex(randomblob(16)))),
  evento_id text not null references event(id) on delete cascade,
  perfil_id text not null references profile(id) on delete cascade,
  estado    text not null default 'inscrito' check (estado in ('inscrito','cancelado','compareceu')),
  unique (evento_id, perfil_id)
);

-- ---------- PARCEIROS ----------
create table partner (
  id         text primary key default (lower(hex(randomblob(16)))),
  nome       text not null,
  slug       text not null unique,
  tipo       text,
  pais_id    text references territory(id),
  logo_url   text,
  website    text,
  descricao  text,
  criado_em  text not null default (datetime('now'))
);

create table partnership (
  id          text primary key default (lower(hex(randomblob(16)))),
  parceiro_id text not null references partner(id) on delete cascade,
  projeto_id  text not null references project(id) on delete cascade,
  tipo        text,
  unique (parceiro_id, projeto_id)
);

-- ---------- CONSULTAS PÚBLICAS ----------
create table inquiry (
  id         text primary key default (lower(hex(randomblob(16)))),
  pergunta   text not null,
  contexto   text,
  pais_id    text references territory(id),
  opcoes     text not null default '[]',   -- JSON
  abre_em    text not null default (datetime('now')),
  fecha_em   text,
  estado     text not null default 'publicado' check (estado in ('rascunho','pendente','publicado','arquivado','rejeitado')),
  criado_em  text not null default (datetime('now'))
);

create table inquiry_vote (
  id          text primary key default (lower(hex(randomblob(16)))),
  consulta_id text not null references inquiry(id) on delete cascade,
  perfil_id   text not null references profile(id) on delete cascade,
  opcao_idx   integer not null,
  unique (consulta_id, perfil_id)
);

-- ---------- VILA AI ----------
create table ai_conversation (
  id            text primary key default (lower(hex(randomblob(16)))),
  perfil_id     text not null references profile(id) on delete cascade,
  mensagens     text not null default '[]',  -- JSON
  criado_em     text not null default (datetime('now')),
  atualizado_em text not null default (datetime('now'))
);

-- ---------- NOTIFICAÇÕES ----------
create table notification (
  id         text primary key default (lower(hex(randomblob(16)))),
  destino_id text not null references profile(id) on delete cascade,
  tipo       text not null,
  titulo     text not null,
  descricao  text,
  link       text,
  lida       integer not null default 0,
  criado_em  text not null default (datetime('now'))
);

-- ---------- REGISTO RAIZ ----------
insert into territory (kind, nome, slug) values ('mundo', 'Mundo', 'mundo');
