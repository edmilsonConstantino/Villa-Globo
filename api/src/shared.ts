import type { Response } from 'express';
import { db } from './db';
import type { SessionUser } from './auth';

/** Pequenas funções usadas por vários routers (evita copiar o mesmo código). */

export const clean = (value: unknown, max = 200) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

export const slugify = (value: string, fallback = 'item', max = 60) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max) || fallback;

export const TEMAS = [
  'ambiente',
  'educacao',
  'cultura',
  'tecnologia',
  'saude',
  'direitos_humanos',
  'empreendedorismo',
  'outros',
] as const;

export const ESTADOS = ['rascunho', 'pendente', 'publicado', 'arquivado', 'rejeitado'] as const;

const TEMA_ALIAS: Record<string, string> = {
  'direitos-humanos': 'direitos_humanos',
  direito_humanos: 'direitos_humanos',
  direitos_humanos: 'direitos_humanos',
  outro: 'outros',
};

export const normalizarTema = (value: unknown): string | null => {
  const raw = clean(value, 40).toLowerCase();
  const tema = TEMA_ALIAS[raw] ?? raw;
  return (TEMAS as readonly string[]).includes(tema) ? tema : null;
};

export const podeModerar = (user: SessionUser | null) =>
  Boolean(user && (user.papel === 'moderador_comunidade' || user.papel === 'gestor'));

/**
 * Valida o ?estado= de uma lista. Devolve o estado, ou null quando já
 * respondeu com erro (400 estado inválido, 401 sem sessão, 403 sem permissão).
 */
export function estadoDeLista(
  estadoPedido: string,
  user: SessionUser | null,
  res: Response,
  recurso: string
): string | null {
  const estado = estadoPedido || 'publicado';
  if (!(ESTADOS as readonly string[]).includes(estado)) {
    res.status(400).json({ error: 'Estado inválido.' });
    return null;
  }
  if (estado === 'publicado') return estado;
  if (!user) {
    res.status(401).json({ error: `Precisas de entrar para ver ${recurso}.` });
    return null;
  }
  if (!podeModerar(user)) {
    res.status(403).json({ error: 'A tua conta não tem permissão para isto.' });
    return null;
  }
  return estado;
}

/** True quando o corpo traz algum campo de território (id, slug ou ISO2). */
export const temTerritorio = (body: Record<string, unknown>) =>
  ['territorio_id', 'pais_id', 'pais_slug', 'territorio_slug', 'pais_iso2'].some(
    (campo) => body[campo] !== undefined
  );

/** Lê o território do corpo (id, slug ou ISO2) e valida na base. */
export function lerTerritorio(
  body: Record<string, unknown>,
  erro = 'Território não encontrado.',
  opcoes: { soPais?: boolean } = {}
): { ok: true; id: string | null } | { ok: false; error: string } {
  const id = clean(body.territorio_id, 80) || clean(body.pais_id, 80);
  const slug = clean(body.pais_slug, 80) || clean(body.territorio_slug, 80);
  const iso2 = clean(body.pais_iso2, 4);
  if (!id && !slug && !iso2) return { ok: true, id: null };

  const row = db
    .prepare(
      `select id from territory
        where (id = @id or slug = @slug or lower(iso2) = lower(@iso2))
          ${opcoes.soPais ? "and kind = 'pais'" : ''}`
    )
    .get({ id: id || '__', slug: slug || '__', iso2: iso2 || '__' }) as
    | { id: string }
    | undefined;

  if (!row) return { ok: false, error: erro };
  return { ok: true, id: row.id };
}

/** Cria uma notificação para um perfil (sem perfil, não faz nada). */
export function notificar(
  perfilId: string | null | undefined,
  tipo: string,
  titulo: string,
  descricao: string,
  link: string | null = null
) {
  if (!perfilId) return;
  db.prepare(
    `insert into notification (destino_id, tipo, titulo, descricao, link)
     values (?, ?, ?, ?, ?)`
  ).run(perfilId, tipo, titulo, descricao, link);
}
