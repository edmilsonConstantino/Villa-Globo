import { Router, type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db } from './db';
import { lerSetting } from './settings';

const COOKIE_NAME = 'vila_session';
const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  nome: string;
  handle: string;
  email: string;
  papel: 'cidadao' | 'moderador_comunidade' | 'parceiro' | 'gestor';
  avatar_url: string | null;
  pais_id: string | null;
}

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

const clean = (value: unknown, max = 200) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const slugify = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'membro';

/** Cria a sessão na base e devolve o token que vai no cookie. */
function startSession(perfilId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expira = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare(
    `insert into session (perfil_id, token_hash, expira_em)
     values (?, ?, ?)`
  ).run(perfilId, sha256(token), expira.toISOString());
  return token;
}

function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

/** Utilizador da sessão atual, ou null. */
export function currentUser(req: Request): SessionUser | null {
  const token: unknown = req.cookies?.[COOKIE_NAME];
  if (typeof token !== 'string' || !token) return null;

  const row = db
    .prepare(
      `select p.id, p.nome, p.handle, p.email, p.papel, p.avatar_url, p.pais_id
         from session s
         join profile p on p.id = s.perfil_id
        where s.token_hash = ? and s.expira_em > datetime('now')`
    )
    .get(sha256(token)) as SessionUser | undefined;

  return row ?? null;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = currentUser(req);
  if (!user) {
    res.status(401).json({ error: 'Precisas de entrar para fazer isto.' });
    return;
  }
  (req as Request & { user?: SessionUser }).user = user;
  next();
}

export const requireRole =
  (...papeis: SessionUser['papel'][]) =>
  (req: Request, res: Response, next: NextFunction) => {
    const user = currentUser(req);
    if (!user) {
      res.status(401).json({ error: 'Precisas de entrar para fazer isto.' });
      return;
    }
    if (!papeis.includes(user.papel)) {
      res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
      return;
    }
    (req as Request & { user?: SessionUser }).user = user;
    next();
  };

export const authRouter = Router();

// ---------- Criar conta ----------
authRouter.post('/register', (req, res) => {
  if (lerSetting('permitir_registo') === '0') {
    res.status(403).json({ error: 'O registo está fechado de momento.' });
    return;
  }
  const nome = clean(req.body?.nome, 80);
  const email = clean(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const handleInput = clean(req.body?.handle, 40);

  if (nome.length < 2) {
    res.status(400).json({ error: 'Escreve o teu nome.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    res.status(400).json({ error: 'O email não parece válido.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'A palavra-passe precisa de pelo menos 8 caracteres.' });
    return;
  }

  const exists = db.prepare('select id from profile where email = ?').get(email);
  if (exists) {
    res.status(409).json({ error: 'Já existe uma conta com este email.' });
    return;
  }

  // handle único: junta um sufixo quando o nome já está usado
  const base = slugify(handleInput || nome);
  let handle = base;
  let n = 1;
  while (db.prepare('select id from profile where handle = ?').get(handle)) {
    handle = `${base}-${n++}`;
  }

  const perfilId = crypto.randomUUID();
  const passwordHash = bcrypt.hashSync(password, 10);

  const create = db.transaction(() => {
    db.prepare(
      `insert into profile (id, email, nome, handle, papel) values (?, ?, ?, ?, 'cidadao')`
    ).run(perfilId, email, nome, handle);
    db.prepare(`insert into credential (perfil_id, password_hash) values (?, ?)`).run(
      perfilId,
      passwordHash
    );
  });
  create();

  const token = startSession(perfilId);
  setSessionCookie(res, token);

  const user = db
    .prepare('select id, nome, handle, email, papel, avatar_url, pais_id from profile where id = ?')
    .get(perfilId) as SessionUser;

  res.status(201).json({ user });
});

// ---------- Entrar ----------
authRouter.post('/login', (req, res) => {
  const email = clean(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Escreve o email e a palavra-passe.' });
    return;
  }

  const row = db
    .prepare(
      `select p.id, p.nome, p.handle, p.email, p.papel, p.avatar_url, p.pais_id, c.password_hash
         from profile p
         join credential c on c.perfil_id = p.id
        where p.email = ?`
    )
    .get(email) as (SessionUser & { password_hash: string }) | undefined;

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    res.status(401).json({ error: 'Email ou palavra-passe errados.' });
    return;
  }

  const token = startSession(row.id);
  setSessionCookie(res, token);

  const { password_hash: _ignored, ...user } = row;
  res.json({ user });
});

// ---------- Sair ----------
authRouter.post('/logout', (req, res) => {
  const token: unknown = req.cookies?.[COOKIE_NAME];
  if (typeof token === 'string' && token) {
    db.prepare('delete from session where token_hash = ?').run(sha256(token));
  }
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

// ---------- Quem sou eu ----------
authRouter.get('/me', (req, res) => {
  const user = currentUser(req);
  res.json({ user });
});
