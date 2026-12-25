import { Router } from 'express';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './seed-demo';

/** Lista pública das contas demo, para o ecrã de login mostrar acesso rápido. */
export const demoRouter = Router();

demoRouter.get('/api/auth/demo', (_req, res) => {
  res.json({
    password: DEMO_PASSWORD,
    accounts: DEMO_ACCOUNTS.map(({ email, nome, papel }) => ({ email, nome, papel })),
  });
});
