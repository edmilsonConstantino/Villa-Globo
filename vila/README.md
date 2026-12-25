# VILA GLOBO — Esboço da Estrutura do Sistema

> Este diretório é o esboço (blueprint de implementação) da plataforma VILA GLOBO,
> criado a partir da análise do frontend existente (`src/`), das UIs de referência
> (`UI VILA GLOBO/`) e do documento `VILA Global BLUEPRINT TECH.docx` (v1.0).

## O que é a VILA GLOBO

Plataforma cívica global em português que organiza o mundo numa **hierarquia territorial**
(Mundo → País → Região → Território → Município → Freguesia → Módulos) e oferece módulos de:

- **Comunidade Global** — comunidades por tema (ambiente, educação, cultura, tecnologia, saúde, direitos humanos, empreendedorismo), exploração e criação de comunidades
- **Impacto Global** — iniciativas e indicadores por categoria e por região
- **Mundo em Movimento** — notícias globais
- **Eventos Globais** — calendário e eventos
- **VILA AI** — copiloto de inteligência coletiva (voluntariado, parceiros, financiamento)
- **Parceiros Globais** — alianças e projetos co-financiados
- **Perfil VILA** — identidade do cidadão ativo (territórios, interesses)
- **Painel de Gestão** — área de governança/admin (12 módulos: territórios, projetos, consultas, eventos, parceiros, recursos, relatórios, configurações…)

## Estado atual do repositório

| Camada | Estado |
|---|---|
| Frontend (`src/`) | ✅ Demo funcional: 60+ views React 19 + Tailwind 4, mas com dados **hardcoded** (`countriesData.ts`, `demoUsers.ts`) e router ad-hoc por hash/query |
| Backend | ❌ Não existe — nenhum endpoint, nenhuma base de dados, autenticação fictícia (`DemoUserSwitcher`) |
| Blueprint | ✅ `VILA Global BLUEPRINT TECH.docx` define stack-alvo: Next.js 15, Supabase, mapa vetor flat |
| UIs de referência | ✅ 20+ mockups PNG em `UI VILA GLOBO/` (público, parceiros, perfil, definições e painel de gestão completo) |

## Estrutura deste esboço

```
vila/
├── README.md                          ← este ficheiro
├── extracao_blueprint.txt             ← blueprint docx extraído (referência)
├── docs/
│   ├── 01-analise-estado-atual.md     ← auditoria do que já existe
│   ├── 02-arquitetura-proposta.md     ← arquitetura-alvo + modelo de dados + pastas
│   └── 03-roadmap-implementacao.md    ← fases com critérios de aceitação
├── supabase/                          ← backend (Postgres + Auth + Storage + Edge)
│   ├── config.toml
│   ├── schema/0001_schema_inicial.sql ← tabelas + hierarquia territorial + RLS
│   └── functions/vila-ai/index.ts     ← edge function do copiloto
└── sistema/                           ← frontend Next.js 15 (migração de src/)
    ├── package.json
    ├── next.config.mjs
    ├── .env.example
    └── src/
        ├── app/                       ← rotas App Router (1 por view existente)
        ├── lib/supabase/              ← clientes auth/db (browser + server)
        ├── lib/mapa/                  ← map vector flat (d3-geo + world-atlas)
        └── types/domain.ts            ← modelo de domínio partilhado
```

## Como começar a implementação

1. Ler `docs/01-analise-estado-atual.md` (o que se aproveita do código atual)
2. Ler `docs/02-arquitetura-proposta.md` (decisões de engenharia e divisão de responsabilidades)
3. Executar o roadmap `docs/03-roadmap-implementacao.md` fase a fase — Fase 0 = provisionar Supabase e migrar o router para Next.js App Router
4. Os stubs de `supabase/` e `sistema/` já contêm as assinaturas/interfaces para preencher sem redesenho
