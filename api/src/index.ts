import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import { backup, counts, db, dbPath } from './db';
import { authRouter } from './auth';
import { communitiesRouter } from './communities';
import { impactRouter, projectsRouter } from './projects';
import { newsRouter } from './news';
import { eventsRouter } from './events';
import { partnersRouter, partnershipsRouter } from './partners';
import { inquiriesRouter } from './inquiries';
import { aiRouter } from './ai';
import { adminRouter } from './admin';
import { demoRouter } from './demo';
import { requireRole } from './auth';
import { DEMO_ACCOUNTS, seedDemoUsers } from './seed-demo';
import { seedTerritories } from './seed-territories';

// Países na tabela territory, uma vez (desliga com VILA_SEED_TERRITORIES=0).
if (process.env.VILA_SEED_TERRITORIES !== '0') {
  const paises = db.prepare("select count(*) as n from territory where kind = 'pais'").get() as {
    n: number;
  };
  if (paises.n === 0) {
    console.log(`[api] ${seedTerritories()} países importados para territory`);
  }
}

// Contas demo prontas em cada arranque (desliga com VILA_SEED_DEMO=0).
if (process.env.VILA_SEED_DEMO !== '0') {
  seedDemoUsers();
}

// Contagens reais por território (comunidades, projetos e cidadãos).
const COUNT_SQL = `
  (select count(*) from community c where c.pais_id = t.id and c.estado = 'publicado') as comunidades,
  (select count(*) from project p
     where coalesce(p.pais_id, p.territorio_id) = t.id and p.estado = 'publicado') as projetos,
  (select count(*) from profile u where u.pais_id = t.id) as cidadaos`;

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// ---------- Autenticação ----------
app.use('/api/auth', authRouter);
app.use(demoRouter);

// ---------- Comunidades ----------
app.use('/api/communities', communitiesRouter);

// ---------- Projetos e impacto ----------
app.use('/api/projects', projectsRouter);
app.use('/api/impact', impactRouter);

// ---------- Notícias, eventos e parceiros ----------
app.use('/api/news', newsRouter);
app.use('/api/events', eventsRouter);
app.use('/api/partners', partnersRouter);
app.use('/api/partnerships', partnershipsRouter);

// ---------- Consultas públicas ----------
app.use('/api/inquiries', inquiriesRouter);

// ---------- VILA AI ----------
app.use('/api/ai', aiRouter);

// ---------- Painel de gestão (só gestor) ----------
app.use('/api/admin', adminRouter);

// ---------- Saúde ----------
app.get('/api/health', (_req, res) => {
  try {
    db.prepare('select 1').get();
    res.json({ ok: true, db: 'ok', path: dbPath, counts: counts() });
  } catch (err) {
    res.status(500).json({ ok: false, db: 'erro', error: (err as Error).message });
  }
});

// ---------- Territórios ----------
app.get('/api/territories', (req, res) => {
  const kind = typeof req.query.kind === 'string' ? req.query.kind : undefined;
  const parent = typeof req.query.parent === 'string' ? req.query.parent : undefined;

  const where: string[] = [];
  const params: unknown[] = [];
  if (kind) {
    where.push('kind = ?');
    params.push(kind);
  }
  if (parent) {
    where.push('parent_id = ?');
    params.push(parent);
  }

  const rows = db
    .prepare(
      `select t.id, t.kind, t.parent_id, t.nome, t.slug, t.iso2, t.bandeira_url,
              t.populacao, t.lat, t.lng, t.regiao, ${COUNT_SQL}
         from territory t
        ${where.length ? `where ${where.map((w) => w.replace(/^(\w+)/, 't.$1')).join(' and ')}` : ''}
        order by t.nome`
    )
    .all(...params);

  res.json({ data: rows });
});

app.get('/api/territories/:slug', (req, res) => {
  const row = db
    .prepare(`select t.*, ${COUNT_SQL} from territory t where t.slug = ? or t.iso2 = ?`)
    .get(req.params.slug.toLowerCase(), req.params.slug.toUpperCase());

  if (!row) {
    res.status(404).json({ error: 'Território não encontrado' });
    return;
  }
  res.json({ data: row });
});

// ---------- Cópia de segurança manual ----------
app.post('/api/backup', requireRole('gestor'), (_req, res) => {
  res.json({ ok: true, file: backup() });
});

// ---------- Erros ----------
app.use((_req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[api]', err);
  res.status(500).json({ error: 'Erro interno' });
});

const port = Number(process.env.API_PORT ?? 3001);
app.listen(port, '127.0.0.1', () => {
  console.log(`[api] VILA API em http://127.0.0.1:${port}`);
  console.log(`[api] base de dados: ${dbPath}`);
  if (process.env.VILA_SEED_DEMO !== '0') {
    console.log(`[api] contas demo (${DEMO_ACCOUNTS.length}) prontas — ver GET /api/auth/demo`);
  }
});
