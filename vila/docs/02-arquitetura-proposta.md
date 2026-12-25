# 02 · Arquitetura Proposta — VILA GLOBO

Documento de engenharia que define a arquitetura-alvo para implementação real.
Source de verdade: blueprint `vila/extracao_blueprint.txt` + mockups `UI VILA GLOBO/`.

## 1. Diagrama geral

```
┌──────────────────────────────────────────────────────────────────────┐
│                       NAVEGADOR / PWA                                │
│  Next.js 15 (App Router) · React 19 · Tailwind 4                     │
│  Zustand (estado) · Recharts (indicadores) · d3-geo + topojson       │
│  (mapa flat vetorial, dado world-atlas — sem chave paga)             │
└───────────────┬──────────────────────────────────────────────────────┘
                │  RSC/Server Components ▸ fetch directo
                │  Route Handlers /api/* ▸ lógica de servidor
                ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        SUPABASE (BaaS)                               │
│  ┌────────────┐ ┌──────────┐ ┌───────────┐ ┌───────────────────────┐  │
│  │ Postgres   │ │ Auth     │ │ Storage   │ │ Realtime              │  │
│  │ 14 tabelas │ │ email +  │ │ imagens,  │ │ presence chat/notifs  │  │
│  │ + RLS      │ │ OAuth    │ │ geojson   │ └───────────────────────┘  │
│  └────────────┘ └──────────┘ └───────────┘                            │
│  Edge Functions: vila-ai (copiloto LLM)                              │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. Decisões de engenharia (e porquê)

| # | Decisão | Justificação |
|---|---|---|
| D1 | **Supabase como backend** | Blueprint declara-o; Postgres + Auth + Storage + Realtime sem gerir servidores; RLS dá segurança por linha (perfeito para comunidades/territórios) |
| D2 | **Mapa com d3-geo + topojson (world-atlas)** em vez de Mapbox | Já existe no repositório (root `package.json`), custo zero (sem chave/serviço pago) e cumpre a exigência "flat vector map" do blueprint. Mapbox fica como opção futura |
| D3 | **Next.js 15 App Router** | Router de verdade substitui o router ad-hoc por hash de `App.tsx`; Server Components reduzem JS no cliente (apto para internet lenta); há já um esboço (`app/mundo-em-movimento/page.tsx`) |
| D4 | **Migração incremental das views existentes** | As 60+ views não são reescritas: são movidas para `sistema/src` e as fontes de dados hardcoded são substituídas por queries Supabase atrás de uma camada `lib/db/*` |
| D5 | **Zustand para estado de sessão/tema/UI** | Recomendado pelo blueprint; substitui props-drilling de `App.tsx` |
| D6 | **RBAC por papéis + RLS** | `cidadao`, `moderador_comunidade`, `parceiro`, `gestor` — o mesmo critério usado pelas views demo (`currentUser.isAdmin`) |

## 3. Modelo de dados (Postgres)

Hierarquia territorial por **tabela auto-referenciada** (cumpre Mundo→País→…→Freguesia
sem 6 tabelas iguais):

```
territory(id, tipo, nome, slug, parent_id→territory, geom, populacao)
    tipo: 'mundo' | 'pais' | 'regiao' | 'territorio' | 'municipio' | 'freguesia'
```

Entidades principais:

```
profile            (utilizador ligado a auth.users; papel, país, interesses[])
community          (comunidade; tema, territory_id, criador, estado)
community_member   (perfil ↔ comunidade; papel interno)
project            (projeto/iniciativa; territory_id, tema, orçamento, fundos)
impact_metric      (indicador; project_id ou territory_scope, valor, unidade, data)
event              (evento global; data, local, territory_id, form de inscrição?)
news_article       (mundo-em-movimento; autor, territory_id, published_at)
partner            (organização parceira; tipo, logo, country_id)
partnership        (parceiro ↔ projeto; tipo de colaboração)
inquiry            (consulta pública; estado, votação anónima)
ui_resource        (recurso/infra-estrutura; territory_id, tipo, capacidade)
ai_conversation    (perfil ↔ edge function vila-ai; mensagens JSONB)
notification       (destino perfil; tipo, lida)
```

Detalhe completo em `supabase/schema/0001_schema_inicial.sql` (observações + enums + RLS stubs).

## 4. Estrutura de pastas alvo

```
vila/
├── docs/                     ← esta documentação
├── supabase/                 ← backend
│   ├── schema/               ← migrações SQL (nº sequencial)
│   ├── functions/            ← Edge Functions (Deno) — ex. vila-ai
│   └── storage/              ← buckets: avatares, logos, imagens
└── sistema/                  ← frontend Next.js 15 (migração de src/)
    └── src/
        ├── app/              ← rotas = as views existentes, 1:1
        │   ├── (publico)/    ← layout público: Header + Sidebar + painel direito
        │   ├── (painel)/     ← layout admin: AdminLayout substitui placeholder
        │   └── api/          ← route handlers (proxies + lógica servidor)
        ├── lib/db/           ← queries por entidade (país, comunidade, evento…)
        ├── lib/supabase/     ← clientes browser/server
        ├── lib/mapa/         ← conversão topojson→territórios, cores por continente
        ├── stores/           ← Zustand: tema, sessão, país selecionado
        ├── types/domain.ts   ← tipos partilhados (supersedes types.ts)
        └── components/<module>/  ← views existentes migradas por módulo
```

## 5. Segurança e privacidade

- **RLS activa** em todas as tabelas: leitura pública de conteúdo publicado; escrita só autenticada; gestão só `gestor`
- Autenticação: **email + OAuth (Google)** inicial, com perfis completados no primeiro login
- **Não armazenar dados sensíveis** de menores; termos de consentimento explicitados no registo (boas práticas: princípio da minimização)
- Rate limiting das edge functions; keys de LLM apenas no servidor

## 6.国际上 i18n e acessibilidade

- pt-MZ como língua base + en; ficheiros de traduções em `sistema/src/i18n/`
- WCAG 2.1 AA alvo: navegação por teclado, contraste AA, aria nos modais (já parcial nos modais existentes)
