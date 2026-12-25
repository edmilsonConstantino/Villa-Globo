-- ============================================================
-- 0001 · Schema inicial — Plataforma VILA GLOBO
-- Executar no Supabase (SQL editor ou supabase db push)
-- Referência: vila/docs/02-arquitetura-proposta.md
-- ============================================================

-- ---------- ENUMS ----------
create type territory_kind as enum ('mundo','pais','regiao','territorio','municipio','freguesia');
create type profile_role  as enum ('cidadao','moderador_comunidade','parceiro','gestor');
create type content_state as enum ('rascunho','pendente','publicado','arquivado','rejeitado');
create type project_theme as enum ('ambiente','educacao','cultura','tecnologia','saude','direitos_humanos','empreendedorismo','outros');

-- ---------- HIERARQUIA TERRITORIAL (auto-referenciada) ----------
-- Mundo → País → Região → Território → Município → Freguesia
create table territory (
  id          uuid primary key default gen_random_uuid(),
  kind        territory_kind not null,
  parent_id   uuid references territory(id) on delete cascade,
  nome        text not null,
  slug        text not null unique,
  iso2        char(2),            -- só para kind='pais'
  bandeira_url text,
  geom        jsonb,              -- simplificado; sem geometria pesada
  populacao   bigint,
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (kind <> 'mundo' or parent_id is null)  -- só o mundo não tem pai
);
create index territory_parent_idx on territory(parent_id);
create index territory_kind_idx   on territory(kind);

-- ---------- PERFIS (ligados a auth.users) ----------
create table profile (
  id           uuid primary key references auth.users(id) on delete cascade,
  nome         text not null,
  handle       text unique not null,
  papel        profile_role not null default 'cidadao',
  pais_id      uuid references territory(id),
  bio          text,
  avatar_url   text,
  interesses   project_theme[] not null default '{}',
  criado_em    timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- COMUNIDADES ----------
create table community (
  id           uuid primary key default gen_random_uuid(),
  nome         text not null,
  slug         text unique not null,
  tema         project_theme not null,
  descricao    text,
  pais_id      uuid references territory(id),
  estado       content_state not null default 'pendente',  -- mediação antes de publicar
  criador_id   uuid not null references profile(id),
  criado_em    timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table community_member (
  id           uuid primary key default gen_random_uuid(),
  comunidade_id uuid not null references community(id) on delete cascade,
  perfil_id    uuid not null references profile(id) on delete cascade,
  papel_interno text not null default 'membro', -- membro | moderador
  entrou_em    timestamptz not null default now(),
  unique (comunidade_id, perfil_id)
);

-- ---------- PROJETOS E IMPACTO ----------
create table project (
  id           uuid primary key default gen_random_uuid(),
  nome         text not null,
  tema         project_theme not null,
  territorio_id uuid references territory(id),
  descricao    text,
  objetivo     numeric,          -- ex.: valor ou nº alvo
  progresso    numeric not null default 0,
  orcamento    numeric,
  estado       content_state not null default 'pendente',
  criador_id   uuid references profile(id),
  pais_id      uuid references territory(id),
  criado_em    timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table impact_metric (
  id            uuid primary key default gen_random_uuid(),
  projeto_id    uuid references project(id) on delete cascade,
  territorio_id uuid references territory(id),
  nome          text not null,       -- ex.: "Árvores plantadas"
  valor         numeric not null,
  unidade       text,
  medicao_data  date not null default current_date,
  criado_em     timestamptz not null default now()
);

-- ---------- CONTEÚDO EDITORIAL ----------
create table news_article (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null,
  resumo      text,
  corpo       text,
  autor_id    uuid references profile(id),
  tema        project_theme,
  territorio_id uuid references territory(id),
  estado      content_state not null default 'rascunho',
  publicado_em timestamptz,
  criado_em   timestamptz not null default now()
);

create table event (
  id           uuid primary key default gen_random_uuid(),
  titulo       text not null,
  descricao    text,
  comeca_em    timestamptz not null,
  termina_em   timestamptz,
  local        text,
  territorio_id uuid references territory(id),
  online_url   text,
  inscricao_params jsonb,   -- formulário extra de inscrição (pt/en)
  estado       content_state not null default 'publicado',
  criado_em    timestamptz not null default now()
);

create table event_attendance (
  id        uuid primary key default gen_random_uuid(),
  evento_id uuid not null references event(id) on delete cascade,
  perfil_id uuid not null references profile(id) on delete cascade,
  estado    text not null default 'inscrito', -- inscrito | cancelado | compareceu
  unique (evento_id, perfil_id)
);

-- ---------- PARCEIROS ----------
create table partner (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  slug        text unique not null,
  tipo        text,                    -- ong | universidade | empresa | fundação…
  pais_id     uuid references territory(id),
  logo_url    text,
  website     text,
  descricao   text,
  criado_em   timestamptz not null default now()
);

create table partnership (  -- parceiro ↔ projeto (alianças/co-financiados)
  id          uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references partner(id) on delete cascade,
  projeto_id  uuid not null references project(id) on delete cascade,
  tipo        text,                    -- cofinanciamento | apoio_tecnico | apoio_logistico…
  unique (parceiro_id, projeto_id)
);

-- ---------- CONSULTAS PÚBLICAS ----------
create table inquiry (
  id          uuid primary key default gen_random_uuid(),
  pergunta    text not null,
  contexto    text,
  pais_id     uuid references territory(id),
  opcoes      jsonb not null default '[]',
  abre_em     timestamptz not null default now(),
  fecha_em    timestamptz,
  estado      content_state not null default 'publicado',
  criado_em   timestamptz not null default now()
);

create table inquiry_vote (
  id         uuid primary key default gen_random_uuid(),
  consulta_id uuid not null references inquiry(id) on delete cascade,
  perfil_id  uuid not null references profile(id) on delete cascade,
  opcao_idx  int not null,
  unique (consulta_id, perfil_id)
);

-- ---------- VILA AI ----------
create table ai_conversation (
  id          uuid primary key default gen_random_uuid(),
  perfil_id   uuid not null references profile(id) on delete cascade,
  mensagens   jsonb not null default '[]',   -- [{role, content, fontes[]}, …]
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- NOTIFICAÇÕES ----------
create table notification (
  id         uuid primary key default gen_random_uuid(),
  destino_id uuid not null references profile(id) on delete cascade,
  tipo       text not null,      -- projeto | comunidade | evento | sistema
  titulo     text not null,
  descricao  text,
  link       text,
  lida       boolean not null default false,
  criado_em  timestamptz not null default now()
);

-- ============================================================
-- SEGURANÇA: tudo com RLS desde o nascimento
-- ============================================================
alter table territory        enable row level security;
alter table profile          enable row level security;
alter table community        enable row level security;
alter table community_member enable row level security;
alter table project          enable row level security;
alter table impact_metric    enable row level security;
alter table news_article     enable row level security;
alter table event            enable row level security;
alter table event_attendance enable row level security;
alter table partner          enable row level security;
alter table partnership      enable row level security;
alter table inquiry          enable row level security;
alter table inquiry_vote     enable row level security;
alter table ai_conversation  enable row level security;
alter table notification     enable row level security;

-- helper de papel (usável nas policies)
create or replace function current_profile_role() returns profile_role
language sql stable as $$
  select papel from profile where id = auth.uid();
$$;

-- territori, comunidades e projetos publicados: público; escrita: autenticada; gestor: tudo
create policy "territorio_publico" on territory
  for all using (true) with check (auth.uid() is not null and current_profile_role() = 'gestor');

create policy "comunidades_publicas" on community
  for select using (estado = 'publicado' or criador_id = auth.uid() or current_profile_role() = 'gestor');
create policy "comunidades_escrever" on community
  for all using (auth.uid() = criador_id or current_profile_role() = 'gestor')
  with check (auth.uid() = criador_id or current_profile_role() = 'gestor');

create policy "projetos_publicos" on project
  for select using (estado = 'publicado' or criador_id = auth.uid() or current_profile_role() = 'gestor');
create policy "projetos_escrever" on project
  for all using (auth.uid() = criador_id or current_profile_role() = 'gestor')
  with check (auth.uid() = criador_id or current_profile_role() = 'gestor');

create policy "metricas_publicas" on impact_metric
  for select using (true);
create policy "metricas_escrever" on impact_metric
  for all using (auth.uid() is not null) with check (auth.uid() is not null);

create policy "artigos_publicos" on news_article
  for select using (estado = 'publicado' or current_profile_role() = 'gestor');
create policy "artigos_gestor" on news_article
  for all using (current_profile_role() = 'gestor') with check (current_profile_role() = 'gestor');

create policy "eventos_publicos" on event
  for select using (estado = 'publicado');
create policy "eventos_gestor" on event
  for all using (current_profile_role() = 'gestor') with check (current_profile_role() = 'gestor');

-- privacidade: cada utilizador só vê os seus registos delicados
create policy "conversa_propria" on ai_conversation
  for all using (auth.uid() = perfil_id) with check (auth.uid() = perfil_id);
create policy "notificacao_propria" on notification
  for all using (auth.uid() = destino_id) with check (auth.uid() = destino_id);

-- resto: select público, escrita autenticada (afinar por fase, cf. roadmap)
create policy "perfis_publicos"  on profile  for select using (true);
create policy "perfis_proprios"  on profile
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "membros_publicos" on community_member
  for select using (true);
create policy "membros_proprios" on community_member
  for insert with check (auth.uid() = perfil_id);
create policy "votacao_publica"  on inquiry  for select using (true);
create policy "votos_proprios"   on inquiry_vote
  for insert with check (auth.uid() = perfil_id);
create policy "presencas_proprias" on event_attendance
  for all using (auth.uid() = perfil_id) with check (auth.uid() = perfil_id);
create policy "parceiros_publicos" on partner  for select using (true);
create policy "aliancas_publicas"  on partnership for select using (true);

-- ============================================================
-- TRIGGERS
-- ============================================================
-- perfil sobe automaticamente quando o utilizador se registra
create or replace function handle_new_user() returns trigger
language plpgsql security definer as $$
begin
  insert into public.profile (id, nome, handle, papel)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'handle', 'user_' || left(new.id::text, 8)),
    'cidadao'
  );
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- atualizado_em automático nas tabelas que o têm
create or replace function touch_updated_at() returns trigger
language plpgsql as $$
begin new.atualizado_em = now(); return new; end; $$;
create trigger t_sync_profile   before update on profile    for each row execute function touch_updated_at();
create trigger t_sync_comunidad before update on community  for each row execute function touch_updated_at();
create trigger t_sync_projeto   before update on project    for each row execute function touch_updated_at();
create trigger t_sync_conversa  before update on ai_conversation for each row execute function touch_updated_at();

-- ============================================================
-- MUNDO (registro raiz da hierarquia)
-- ============================================================
insert into territory (kind, nome, slug) values ('mundo', 'Mundo', 'mundo');
