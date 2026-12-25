# 04 · Plano de Execução — VILA GLOBO (Node.js + SQLite)

Lista de tarefas para marcar. Marca `[x]` quando estiver feito e confirmado a correr.
Cada etapa termina com algo que se pode usar.

**Stack decidida:** frontend React + Vite · backend Node.js + Express · base de dados SQLite (`better-sqlite3`).
**Como arrancar:** `npm run api` (API, porta 3001) e `npm run dev` (site, porta 3000).
**Verificação de cada etapa:** `npm run lint` e `npm run build` sem erros + o critério da etapa visto no browser.

---

## Etapa 1 · Fundação: API e base de dados — FEITO

- [x] Estrutura `api/` criada
- [x] Schema SQLite com as 16 tabelas do projeto (`api/src/schema.sql`)
- [x] Tabelas `credential` e `session` acrescentadas
- [x] Ligação à base com WAL e chaves estrangeiras (`api/src/db.ts`)
- [x] Migração automática por `user_version`
- [x] Registo raiz "Mundo" criado no primeiro arranque
- [x] Rotas `GET /api/health`, `GET /api/territories`, `GET /api/territories/:slug`
- [x] Rota `POST /api/backup` (cópia de segurança do ficheiro)
- [x] Scripts `npm run api` e `npm run api:watch`
- [x] Vite passa `/api` para `127.0.0.1:3001`
- [x] `.gitignore` ignora `data/` e `*.db`
- [ ] Cópia de segurança automática diária
- [ ] Escrever as variáveis num `.env` (o `.env.example` não aceitou alteração)

**Critério cumprido:** `/api/health` devolveu `{"ok":true,"db":"ok","counts":{"territories":1,...}}`.

---

## Etapa 2 · Router com endereços reais — FEITO

- [x] `src/router/routes.ts` com tabela única de rotas
- [x] Endereços públicos (`/explorar`, `/comunidade/ambiente`, `/painel/territorios`…)
- [x] Apelidos antigos (`#ambiente`, `?tab=...`) a redirecionar
- [x] `App.tsx` sem as quatro listas e sem a cadeia de `if/else`
- [x] `Sidebar.tsx` marca o item ativo pela mesma tabela
- [x] Botão Voltar/Avançar do browser funciona
- [x] Recarregar (F5) mantém a página
- [ ] Confirmar o painel de gestão aberto com um perfil de administrador

**Critério cumprido:** `/impacto` recarregado manteve a página Impacto Global; `/#ambiente` passou para `/comunidade/ambiente`.

---

## Etapa 3 · Entrada a sério — EM CURSO

- [x] Instalar `bcryptjs`, `cookie-parser`
- [x] `api/src/auth.ts`: registo, entrada, saída, `GET /api/auth/me`
- [x] Palavra-passe guardada com hash (nunca em texto)
- [x] Sessão própria em cookie `httpOnly`, válida 30 dias, revogável no servidor
- [x] Papéis: cidadão, moderador, parceiro, gestor
- [x] Funções `requireAuth` e `requireRole` escritas
- [x] `src/lib/api.ts` (cliente com cookie de sessão)
- [x] Ecrã de entrada em página própria: `/entrar` e `/registar`
- [x] Estado de sessão guardado na app depois de recarregar
- [x] Botões "Entrar" e "Criar Conta" do menu levam à página
- [x] Contas demo (uma por papel) criadas no arranque da API: `cidadao@vila.demo`, `moderador@vila.demo`, `parceiro@vila.demo`, `gestor@vila.demo` — palavra-passe `vila2026`
- [x] `GET /api/auth/demo` dá a lista e o ecrã `/entrar` mostra botões de entrada rápida
- [x] `npm run seed:demo` repõe as contas demo; `VILA_SEED_DEMO=0` desliga a criação automática
- [x] Ligar `requireRole('gestor')` às rotas do painel (`/api/admin` — Etapa 8)
- [x] Retirar o `DemoUserSwitcher` do Topbar (ficheiro apagado)
- [x] Topbar, Sidebar e layouts usam a sessão real; sem sessão mostram "Visitante"
- [x] Apagado o `AuthModal` (última entrada falsa de utilizador)
- [ ] Recuperar palavra-passe (email)
- [ ] Limitar tentativas de entrada (proteção contra força bruta)
- [ ] Verificar email no registo

**Critério cumprido:** criei conta, entrei, recarreguei e continuei dentro; palavra-passe errada devolveu 401.

**Nota:** o site público continua aberto. A entrada é uma página à parte (`/entrar`), não um muro.

---

## Etapa 4 · Territórios e mapa com dados reais

- [x] Importar países do `world-atlas` para a tabela `territory` (script de seed)
      `api/src/seed-territories.ts` · `npm run seed:territories` · 174 países com ISO2, bandeira e coordenadas (`world-countries`)
- [x] `GET /api/territories` com contagens (comunidades, projetos, cidadãos)
- [x] Popup do país com bandeira, estado e botão "Explorar País"
- [x] Marcar como exemplo os números que ainda não vêm do banco
- [x] Contagens do cartão de destaque e do popup do país lidas da API (`src/lib/territories.ts`)
- [ ] Trocar `src/data/countriesData.ts` por chamadas à API nos restantes ecrãs (mapa, grelha, pesquisa)

**Critério:** clicar em Portugal mostra números do banco.

---

## Etapa 5 · Comunidades — FEITO

- [x] `POST /api/communities` (criar, fica `pendente`)
- [x] `POST /api/communities/:id/join` e `/leave`
- [x] `GET /api/communities` com filtros (tema, país)
- [x] Aprovar/rejeitar comunidade (moderador ou gestor)
- [x] Histórico de atividades por comunidade
- [x] Assistente "Criar Comunidade" grava de verdade
- [x] Fim do `alert()` em "juntar comunidade"

**Critério:** crio numa conta, aprovo noutra, vejo na lista pública.

---

## Etapa 6 · Projetos e impacto — FEITO

- [x] `POST /api/projects` e edição (`PATCH /api/projects/:id`)
- [x] `POST /api/projects/:id/metrics` (medições de impacto) e `GET /api/projects/:id/metrics`
- [x] `GET /api/impact` agregado por tema e território (mais unidades, evolução mensal e destaques)
- [x] Aprovar/rejeitar projeto (moderador ou gestor): `POST /api/projects/:id/approve` e `/reject`
- [x] Gráficos do Impacto Global a ler a API (`MainImpactGlobalView` sem números fixos)
- [x] "Lançar Iniciativa" grava o projeto na API (fica pendente)
- [x] Estado do projeto: rascunho → pendente → publicado

**Critério cumprido:** uma medição nova num projeto publicado passou a contar no `/api/impact` (resumo, tema, território e evolução) e aparece no ecrã Impacto Global.

---

## Etapa 7 · Notícias, eventos e parceiros — FEITO

- [x] CRUD de artigos com território e data de publicação (`api/src/news.ts`, `/api/news`)
- [x] `GET /api/events` e `POST /api/events/:id/signup` (`api/src/events.ts`, `/api/events`)
- [x] Lotação e lista de inscritos corretas (`GET /api/events/:id/signups`)
- [x] CRUD de parceiros e alianças com projetos (`api/src/partners.ts`, `/api/partners` e `/api/partnerships`)
- [x] Calendário global a ler eventos do banco (`GlobalCalendarWidget`)
- [x] Mundo em Movimento, Eventos, Parceiros e Calendário ligados à API

**Critério cumprido:** a inscrição de Ana Cidadã no "Fórum Global de Comunidades" ficou gravada em `event_attendance` e o ecrã mostrou "Inscrição Confirmada" e "1 inscrito de 2 vagas".

---

## Etapa 8 · Painel de gestão real — FEITO

- [x] Visão geral com KPIs do banco (`/api/admin/overview`, `VisaoGeralView`)
- [x] Territórios e países (`/api/territories` + edição de população/região em `/api/admin/territories/:id`)
- [x] Utilizadores e comunidades (papéis em `/api/admin/users`, aprovar/rejeitar comunidades)
- [x] Projetos e iniciativas (aprovar/rejeitar, mudar estado e registar medições)
- [x] Participação e consultas (`api/src/inquiries.ts`: criar, publicar, apagar e votar)
- [x] Eventos globais (criar, mudar estado, apagar e ver inscritos)
- [x] Parceiros e colaborações (parceiros e alianças com projetos)
- [x] Recursos e infraestrutura (`/api/admin/system` + cópia de segurança)
- [x] Relatórios com exportação CSV (`/api/admin/reports/:tipo`)
- [x] Configurações da plataforma (tabela `setting`, `/api/admin/settings`; afeta registo e aprovação de comunidades)
- [x] Moderação e notificações (tabela `notification`, avisos nas aprovações/rejeições e envio manual)
- [x] Página pública de consultas (`/consultas`, `ConsultasPublicasView`): qualquer pessoa vê; quem tem sessão vota
- [x] Revisão: componentes do painel sem uso removidos (`AcessoRestritoAdminView`, `ImpactoGlobalView`, `ExpandableKpiHeader`, `SectionCard`); consulta de notificações partilhada em `admin.ts`

**Critério cumprido:** o gestor criou uma consulta no painel, votou nela e apagou-a; os restantes ecrãs mostram os dados do banco (KPIs, países, utilizadores, eventos, parceiros, relatórios, configurações e recursos).

---

## Etapa 9 · VILA AI com dados

- [ ] `POST /api/ai` com dados do banco à frente
- [ ] Resposta cita projetos e comunidades (com link)
- [ ] Sem dados da região → "ainda não tenho dados para essa região"
- [ ] Conversas guardadas em `ai_conversation`
- [ ] `VilaAiView` e `VilaAiChatModal` ligados à API

**Critério:** "o que posso fazer em Lisboa?" devolve projetos reais.

---

## Etapa 10 · Qualidade e publicação

- [ ] Testes das rotas críticas (registo, criar comunidade, aprovar)
- [ ] Dividir o pacote (hoje 2,64 MB num só ficheiro)
- [ ] Acessibilidade WCAG AA
- [ ] Servidor com disco que persiste (Railway, Render ou VPS)
- [ ] Cópia de segurança diária a funcionar em produção
- [ ] Publicar com endereço público

**Critério:** build passa, testes passam, site no ar.

---

## Problemas conhecidos (a resolver dentro das etapas)

| Problema | Onde | Etapa |
|---|---|---|
| Login e perfis são de demonstração | `AuthModal`, `demoUsers.ts` | 3 |
| Números fixos no código | `countriesData.ts` (mapa, grelha, pesquisa) | 4 |
| "Juntar comunidade" só mostra `alert()` | `CountryDetailModal` | 5 |
| VILA AI não chama modelo nenhum | `VilaAiView` | 9 |
| Pacote único de 2,6 MB | build | 10 |
| `.env.example` não aceitou edição | raiz | 1 |

---

## Registo de progresso

| Data | Etapa | O que ficou feito | Verificado |
|---|---|---|---|
| 12-12-2026 | 1 | API Node + SQLite, schema, `/api/health` | sim (`curl`) |
| 12-12-2026 | 2 | Tabela única de rotas, endereços reais, F5 mantém página | sim (browser) |
| 12-12-2026 | 3 | Ecrã de login/registo real, sessão em cookie, `/api/auth/*` | sim (curl + browser) |
| 12-12-2026 | 4 | 174 países na `territory`, contagens reais em `/api/territories`, popup do país com números do banco | sim (curl) |
| 15-12-2026 | 5 | API de comunidades, membros, moderação e histórico; ecrã de comunidade ligado à API | sim (browser) |
| 15-12-2026 | 6 | API de projetos, medições e agregado de impacto; ecrã Impacto Global e gráficos lidos da API | sim (curl + browser) |
| 15-12-2026 | 7 | API de notícias, eventos/inscrições, parceiros/alianças; ecrãs e calendário ligados à API | sim (curl + browser) |
| 20-12-2026 | 8 | Painel de gestão real: API `/api/admin` + consultas, 11 ecrãs ligados ao banco, notificações e configurações | sim (curl + browser) |
