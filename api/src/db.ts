import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '../..');

/** Caminho do ficheiro da base de dados (configurável por VILA_DB_PATH). */
export const dbPath =
  process.env.VILA_DB_PATH ?? path.join(projectRoot, 'data', 'vila.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);

// WAL: leituras não ficam à espera das escritas.
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

const SCHEMA_VERSION = 6;

function migrate() {
  const current = db.pragma('user_version', { simple: true }) as number;
  if (current >= SCHEMA_VERSION) return;

  if (current < 1) {
    const sql = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
    db.exec(sql);
    db.pragma('user_version = 1');
  }

  if (current < 2) {
    // Região do país (ex.: "Europa"), usada nos filtros do /explorar.
    const columns = db.prepare("select name from pragma_table_info('territory')").all() as {
      name: string;
    }[];
    if (!columns.some((column) => column.name === 'regiao')) {
      db.exec('alter table territory add column regiao text');
    }
    db.pragma('user_version = 2');
  }

  if (current < 3) {
    // Histórico de atividades por comunidade (criar, entrar, sair, aprovar, rejeitar).
    db.exec(`
      create table if not exists community_activity (
        id            text primary key default (lower(hex(randomblob(16)))),
        comunidade_id text not null references community(id) on delete cascade,
        perfil_id     text references profile(id) on delete set null,
        tipo          text not null check (tipo in ('criada','entrou','saiu','aprovada','rejeitada')),
        criado_em     text not null default (datetime('now'))
      );
      create index if not exists community_activity_comunidade_idx
        on community_activity(comunidade_id, criado_em);
    `);
    db.pragma('user_version = 3');
  }

  if (current < 4) {
    // Índices para projetos e medições de impacto.
    db.exec(`
      create index if not exists project_pais_idx on project(pais_id);
      create index if not exists impact_metric_projeto_idx on impact_metric(projeto_id, medicao_data);
      create index if not exists impact_metric_territorio_idx on impact_metric(territorio_id);
    `);
    db.pragma('user_version = 4');
  }

  if (current < 5) {
    // Índices para artigos, eventos/inscrições e parceiros/alianças.
    db.exec(`
      create index if not exists news_article_estado_idx on news_article(estado, publicado_em);
      create index if not exists news_article_territorio_idx on news_article(territorio_id);
      create index if not exists event_estado_idx on event(estado, comeca_em);
      create index if not exists event_territorio_idx on event(territorio_id);
      create index if not exists event_attendance_evento_idx on event_attendance(evento_id, estado);
      create index if not exists partner_pais_idx on partner(pais_id);
      create index if not exists partnership_projeto_idx on partnership(projeto_id);
    `);
    db.pragma('user_version = 5');
  }

  if (current < 6) {
    // Definições da plataforma (painel de gestão) e índice das notificações.
    db.exec(`
      create table if not exists setting (
        chave         text primary key,
        valor         text not null,
        atualizado_em text not null default (datetime('now'))
      );
      create index if not exists notification_destino_idx on notification(destino_id, criado_em);
    `);
    db.pragma('user_version = 6');
  }
}

migrate();

/** Cópia de segurança simples para data/backups/ (mantém as 7 mais recentes). */
export function backup() {
  const dir = path.join(projectRoot, 'data', 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(dir, `vila-${stamp}.db`);
  db.backup(file).then(() => {
    const old = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.db'))
      .sort()
      .slice(0, -7);
    for (const f of old) fs.unlinkSync(path.join(dir, f));
  });
  return file;
}

export function counts() {
  const one = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  return {
    territories: one('select count(*) as n from territory'),
    profiles: one('select count(*) as n from profile'),
    communities: one('select count(*) as n from community'),
    projects: one('select count(*) as n from project'),
    events: one('select count(*) as n from event'),
  };
}
