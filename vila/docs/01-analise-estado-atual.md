# 01 · Análise do Estado Atual — VILA GLOBO

Auditoria técnica ao código existente neste repositório (raiz `src/`, `app/`, `package.json`).

## 1. Frontend — o que existe e se aproveita

Aplicação React 19 + TypeScript + Tailwind 4 (via `@tailwindcss/vite`), ícones Lucide,
Tema claro/escuro através de `ThemeContext`. **60+ views** já implementadas nos mockups:

### Módulos do lado público
| Módulo | Componente(s) existente(s) | Observação |
|---|---|---|
| Início (hero + mapa) | `MapHeroSection`, `FeaturedCountriesSection`, `WorldMap` | Mapa com pins percentuais no SVG |
| Explorar o Mundo | `ExploreWorldView`, `CountryDetailModal` | 3 colunas + mapa |
| Mundo em Movimento | `GlobalNewsView`, `LatestNewsUpdatesWidget`, `GlobalCalendarWidget` | ☑ mockup "2 UI EXPLORAR" / "3" |
| Eventos Globais | `GlobalEventsView`, `GlobalCalendarWidget` | |
| Comunidade Global | `GlobalCommunityView` + 10 subviews (`CommunityExploreView`, `CommunityEnvironmentView`, `CommunityEducationView`, `CommunityHealthView`, `CommunityTechnologyView`, `CommunityCultureView`, `CommunityEntrepreneurshipView`, `CommunityHumanRightsView`, `CommunityMoreCategoriesView`, `CreateCommunityWizardView`) | wizard de criação já esboçado |
| Impacto Global | `GlobalImpactView` + 7 subviews por categoria, `ImpactModal`, `ImpactRegionMapCard`, `ImpactAnalyticsSection` | |
| VILA AI | `VilaAiView`, `VilaAiChatModal` |Estado: só frontend |
| Parceiros | `GlobalPartnersView` | |
| Perfil VILA | `perfil-vila/PerfilVilaView` (territórios, identidade, interesses ×6 subtabs) | |
| Sobre / Definições | `AboutVilaView`, `SettingsView` (7 tabs) | |

### Painel de Gestão (admin)
`AdminLayout`, `AdminSidebar`, `PainelGestaoPlaceholderView`, `AdminRestrictedAccessView`
— os 12 módulos do mockup "PLATAFORMA VILA PAINEL DE GESTAO" (visão geral, utilizadores
e comunidades, territórios e países, projetos e iniciativas, participação e consultas,
eventos, parceiros, recursos, relatórios, configurações, impacto da plataforma) estão
**mapeados em rotas placeholder** (`PLATAFORMA_TABS` em `src/App.tsx`), sem dados reais.

## 2. Pontos fracos por trás da demo

1. **Dados hardcoded**: `src/data/countriesData.ts` (países com posição no mapa, nº de projetos/comunidades/cidadãos, iniciativas) e `src/data/demoUsers.ts` (perfis demo, incluindo admin).
2. **Router ad-hoc**: `src/App.tsx` (900+ linhas) calcula a rota por `hash` + `?tab=` + `pathname`, com listas gigantes de strings (`COMMUNITY_TABS`, `IMPACT_TABS`, `PLATAFORMA_TABS`, `BREADCRUMB_TABS`) — frágil e sem rotas reais.
3. **Autenticação fictícia**: `AuthModal` + `DemoUserSwitcher` apenas fazem `setIsLoggedIn(true)`; `isAdmin` vem do perfil demo.
4. **Sem persistência**: pedir para "juntar a comunidade" faz `alert()`; nada grava.
5. **VILA AI sem backend**: chat aberto mas sem chamada a qualquer modelo.
6. **Mistura de convenções**: existe `app/mundo-em-movimento/page.tsx` (convenção Next.js App Router) dentro de um projeto Vite — indício de migração planeada não concluída (o blueprint confirma: alvo é Next.js 15).

## 3. Blueprint oficial (docx)

Extraído em `vila/extracao_blueprint.txt`. Pontos-chave declarados:

- **Fluxo territorial**: Mundo → País → Região → Território → Município → Freguesia → Módulos
- **Stack recomendada**: Next.js 15 · React 19 · TypeScript · Tailwind + Shadcn UI · Mapbox GL JS · Lucide · Recharts · Zustand · **Supabase (Auth, DB, Storage)**
- **Mapa flat vetorial** (sem globo 3D), cores por continente, marcadores 3 estados, popup de país com bandeira/status/projetos/comunidades
- **Layout**: sidebar 280px · conteúdo flex · painel direito 420px · max-width 1920px
- **Hierarquia territorial** modelável: País → Região → Território → Município → Freguesia
- Estética "Apple + Airbnb + Notion + Arc Browser", responsivo 3 breakpoints

## 4. Conclusão da análise

O projeto tem **todo o design de produto pronto** (UIs + blueprint + 60+ views) e
**nenhuma infra-estrutura de backend**. O esboço em `02-arquitetura-proposta.md`
define como ligar o frontend existente a um backend real sem reescrever as views,
respeitando o blueprint e substituindo gradualmente os dados hardcoded.
