import { db } from './db';

/** Definições da plataforma guardadas na tabela `setting` (chave -> valor). */
export const SETTING_DEFAULTS = {
  nome_plataforma: 'VILA — Plataforma de Cidadania Global',
  email_suporte: 'suporte@vila.demo',
  /** '1' = qualquer pessoa pode criar conta; '0' = registo fechado. */
  permitir_registo: '1',
  /** '1' = comunidade nova fica pendente; '0' = publica logo. */
  exigir_aprovacao_comunidades: '1',
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

export const SETTING_KEYS = Object.keys(SETTING_DEFAULTS) as SettingKey[];

export function lerSetting(chave: SettingKey): string {
  const row = db.prepare('select valor from setting where chave = ?').get(chave) as
    | { valor: string }
    | undefined;
  return row?.valor ?? SETTING_DEFAULTS[chave];
}

export function lerSettings(): Record<SettingKey, string> {
  const rows = db.prepare('select chave, valor from setting').all() as {
    chave: string;
    valor: string;
  }[];
  const guardadas = new Map(rows.map((r) => [r.chave, r.valor]));
  const result = {} as Record<SettingKey, string>;
  for (const chave of SETTING_KEYS) {
    result[chave] = guardadas.get(chave) ?? SETTING_DEFAULTS[chave];
  }
  return result;
}
