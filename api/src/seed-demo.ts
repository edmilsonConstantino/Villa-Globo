/**
 * Cria contas de demonstração, uma por papel.
 * Correr com: npm run seed:demo
 * Pode correr várias vezes: repõe a palavra-passe e o papel das contas demo.
 */
import bcrypt from 'bcryptjs';
import { db } from './db';

export const DEMO_PASSWORD = 'vila2026';

interface DemoAccount {
  email: string;
  nome: string;
  handle: string;
  papel: 'cidadao' | 'moderador_comunidade' | 'parceiro' | 'gestor';
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: 'cidadao@vila.demo', nome: 'Ana Cidadã', handle: 'ana-cidada', papel: 'cidadao' },
  {
    email: 'moderador@vila.demo',
    nome: 'Miguel Moderador',
    handle: 'miguel-moderador',
    papel: 'moderador_comunidade',
  },
  { email: 'parceiro@vila.demo', nome: 'Rita Parceira', handle: 'rita-parceira', papel: 'parceiro' },
  { email: 'gestor@vila.demo', nome: 'Gonçalo Gestor', handle: 'goncalo-gestor', papel: 'gestor' },
];

export function seedDemoUsers() {
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  // As contas demo ficam em Portugal (se o país já estiver na tabela).
  const portugal = db.prepare("select id from territory where iso2 = 'PT'").get() as
    | { id: string }
    | undefined;

  const run = db.transaction(() => {
    for (const conta of DEMO_ACCOUNTS) {
      const existing = db
        .prepare('select id from profile where email = ?')
        .get(conta.email) as { id: string } | undefined;

      if (existing) {
        db.prepare(
          `update profile set nome = ?, papel = ?, pais_id = coalesce(?, pais_id),
             atualizado_em = datetime('now') where id = ?`
        ).run(conta.nome, conta.papel, portugal?.id ?? null, existing.id);
        db.prepare(
          `insert into credential (perfil_id, password_hash) values (?, ?)
           on conflict(perfil_id) do update set password_hash = excluded.password_hash`
        ).run(existing.id, passwordHash);
        continue;
      }

      // O handle pode estar ocupado por outra conta; nesse caso junta um sufixo.
      let handle = conta.handle;
      let n = 1;
      while (db.prepare('select id from profile where handle = ?').get(handle)) {
        handle = `${conta.handle}-${n++}`;
      }

      const id = crypto.randomUUID();
      db.prepare(
        `insert into profile (id, email, nome, handle, papel, bio, pais_id)
         values (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        conta.email,
        conta.nome,
        handle,
        conta.papel,
        'Conta de demonstração da VILA.',
        portugal?.id ?? null
      );
      db.prepare(`insert into credential (perfil_id, password_hash) values (?, ?)`).run(
        id,
        passwordHash
      );
    }
  });

  run();
}

// Só corre quando o ficheiro é chamado diretamente (npm run seed:demo)
const invokedDirectly = process.argv[1]?.replace(/\\/g, '/').endsWith('seed-demo.ts');
if (invokedDirectly) {
  seedDemoUsers();
  console.log(`[seed] ${DEMO_ACCOUNTS.length} contas demo prontas (palavra-passe: ${DEMO_PASSWORD})`);
  for (const conta of DEMO_ACCOUNTS) {
    console.log(`[seed] ${conta.papel.padEnd(22)} ${conta.email}`);
  }
}
