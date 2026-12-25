/**
 * Tabela única de rotas da VILA.
 * Cada rota tem: id interno (tab), endereço público (path) e apelidos antigos (aliases).
 * Tudo o que antes estava espalhado por App.tsx e Sidebar.tsx lê daqui.
 */

export type SectionId =
  | 'inicio'
  | 'explorar'
  | 'movimento'
  | 'eventos'
  | 'consultas'
  | 'comunidade'
  | 'impacto'
  | 'ia'
  | 'parceiros'
  | 'sobre'
  | 'definicoes'
  | 'entrar'
  | 'perfil'
  | 'plataforma';

export interface RouteDef {
  tab: string;
  path: string;
  section: SectionId;
  label: string;
  aliases?: string[];
}

export const ROUTES: RouteDef[] = [
  // ---------- Secções principais ----------
  { tab: 'inicio', path: '/', section: 'inicio', label: 'Início', aliases: ['inicio', 'home'] },
  { tab: 'explorar', path: '/explorar', section: 'explorar', label: 'Explorar o Mundo', aliases: ['explorar-o-mundo'] },
  {
    tab: 'noticias',
    path: '/mundo-em-movimento',
    section: 'movimento',
    label: 'Mundo em Movimento',
    aliases: ['noticias', 'movimento', 'mundo-em-movimento'],
  },
  { tab: 'eventos', path: '/eventos', section: 'eventos', label: 'Eventos Globais', aliases: ['eventos-globais'] },
  {
    tab: 'consultas',
    path: '/consultas',
    section: 'consultas',
    label: 'Consultas Públicas',
    aliases: ['consultas-publicas', 'votacoes'],
  },
  {
    tab: 'comunidade',
    path: '/comunidade',
    section: 'comunidade',
    label: 'Comunidade Global',
    aliases: ['comunidade-global'],
  },
  { tab: 'impacto', path: '/impacto', section: 'impacto', label: 'Impacto Global', aliases: ['impacto-global'] },
  { tab: 'ia', path: '/vila-ai', section: 'ia', label: 'VILA AI' },
  {
    tab: 'parceiros',
    path: '/parceiros',
    section: 'parceiros',
    label: 'Parceiros Globais',
    aliases: ['parceiros-globais'],
  },
  { tab: 'sobre', path: '/sobre', section: 'sobre', label: 'Sobre a VILA', aliases: ['sobre-a-vila'] },
  {
    tab: 'definicoes',
    path: '/definicoes',
    section: 'definicoes',
    label: 'Definições',
    aliases: ['settings', 'preferencias', 'privacidade', 'seguranca'],
  },

  // ---------- Entrada (fora do menu: o site público continua aberto) ----------
  { tab: 'entrar', path: '/entrar', section: 'entrar', label: 'Entrar', aliases: ['login'] },
  { tab: 'registar', path: '/registar', section: 'entrar', label: 'Criar conta', aliases: ['register', 'criar-conta'] },

  // ---------- Comunidade (sub-páginas) ----------
  { tab: 'ambiente', path: '/comunidade/ambiente', section: 'comunidade', label: 'Ambiente' },
  { tab: 'educacao', path: '/comunidade/educacao', section: 'comunidade', label: 'Educação' },
  { tab: 'cultura', path: '/comunidade/cultura', section: 'comunidade', label: 'Cultura' },
  { tab: 'criar-comunidade', path: '/comunidade/criar', section: 'comunidade', label: 'Criar Comunidade' },
  { tab: 'explorar-comunidade', path: '/comunidade/explorar', section: 'comunidade', label: 'Explorar Comunidades' },
  {
    tab: 'mais',
    path: '/comunidade/mais',
    section: 'comunidade',
    label: 'Mais Categorias',
    aliases: ['mais-categorias'],
  },

  // ---------- Impacto (sub-páginas) ----------
  { tab: 'saude', path: '/impacto/saude', section: 'impacto', label: 'Saúde' },
  { tab: 'tecnologia', path: '/impacto/tecnologia', section: 'impacto', label: 'Tecnologia' },
  { tab: 'empreendedorismo', path: '/impacto/empreendedorismo', section: 'impacto', label: 'Empreendedorismo' },
  { tab: 'direitos-humanos', path: '/impacto/direitos-humanos', section: 'impacto', label: 'Direitos Humanos' },
  {
    tab: 'impacto-cultura',
    path: '/impacto/cultura',
    section: 'impacto',
    label: 'Cultura',
    aliases: ['cultura-impacto'],
  },

  // ---------- Perfil ----------
  {
    tab: 'perfil-vila',
    path: '/perfil',
    section: 'perfil',
    label: 'Perfil VILA',
    aliases: ['perfil', 'meu-perfil'],
  },
  {
    tab: 'territorios',
    path: '/perfil/territorios',
    section: 'perfil',
    label: 'Os meus territórios',
    aliases: ['os-meus-territorios', 'meus-territorios'],
  },
  { tab: 'identidade', path: '/perfil/identidade', section: 'perfil', label: 'Identidade', aliases: ['identidade-vila'] },
  {
    tab: 'interesses',
    path: '/perfil/interesses',
    section: 'perfil',
    label: 'Interesses',
    aliases: ['interesses-geral'],
  },
  { tab: 'interesses-temas', path: '/perfil/interesses/temas', section: 'perfil', label: 'Interesses · Temas' },
  { tab: 'interesses-causas', path: '/perfil/interesses/causas', section: 'perfil', label: 'Interesses · Causas' },
  {
    tab: 'interesses-comunidades',
    path: '/perfil/interesses/comunidades',
    section: 'perfil',
    label: 'Interesses · Comunidades',
  },
  {
    tab: 'interesses-oportunidades',
    path: '/perfil/interesses/oportunidades',
    section: 'perfil',
    label: 'Interesses · Oportunidades',
  },

  // ---------- Painel de Gestão ----------
  {
    tab: 'painel-gestao',
    path: '/painel',
    section: 'plataforma',
    label: 'Painel de Gestão',
    aliases: ['gestao', 'admin'],
  },
  { tab: 'visao-geral', path: '/painel/visao-geral', section: 'plataforma', label: 'Visão Geral' },
  {
    tab: 'gestao-utilizadores',
    path: '/painel/utilizadores',
    section: 'plataforma',
    label: 'Utilizadores e Comunidades',
    aliases: ['utilizadores-comunidades', 'membros'],
  },
  {
    tab: 'territorios-paises',
    path: '/painel/territorios',
    section: 'plataforma',
    label: 'Territórios e Países',
    aliases: ['gestao-territorios'],
  },
  {
    tab: 'projetos-iniciativas',
    path: '/painel/projetos',
    section: 'plataforma',
    label: 'Projetos e Iniciativas',
    aliases: ['gestao-projetos'],
  },
  {
    tab: 'participacao-consultas',
    path: '/painel/consultas',
    section: 'plataforma',
    label: 'Participação e Consultas',
    aliases: ['gestao-consultas'],
  },
  {
    tab: 'eventos-globais-admin',
    path: '/painel/eventos',
    section: 'plataforma',
    label: 'Eventos Globais',
    aliases: ['gestao-eventos'],
  },
  {
    tab: 'gestao-parceiros',
    path: '/painel/parceiros',
    section: 'plataforma',
    label: 'Parceiros e Colaborações',
    aliases: ['parceiros-colaboracoes'],
  },
  {
    tab: 'gestao-recursos',
    path: '/painel/recursos',
    section: 'plataforma',
    label: 'Recursos e Infraestrutura',
    aliases: ['recursos-infraestrutura', 'recursos'],
  },
  {
    tab: 'relatorios-dados',
    path: '/painel/relatorios',
    section: 'plataforma',
    label: 'Relatórios e Dados',
    aliases: ['gestao-relatorios', 'relatorios'],
  },
  {
    tab: 'configuracoes-plataforma',
    path: '/painel/configuracoes',
    section: 'plataforma',
    label: 'Configurações da Plataforma',
    aliases: ['gestao-configuracoes', 'configuracoes'],
  },
  {
    tab: 'impacto-global-plataforma',
    path: '/painel/impacto',
    section: 'plataforma',
    label: 'Impacto Global',
    aliases: ['gestao-impacto', 'impacto-plataforma'],
  },
  {
    tab: 'gestao-suporte',
    path: '/painel/suporte',
    section: 'plataforma',
    label: 'Suporte',
    aliases: ['suporte'],
  },
];

// ---------- Índices ----------
const PATH_TO_TAB = new Map<string, string>();
const ALIAS_TO_TAB = new Map<string, string>();
const TAB_TO_PATH = new Map<string, string>();
const TAB_TO_SECTION = new Map<string, SectionId>();

for (const route of ROUTES) {
  PATH_TO_TAB.set(route.path.toLowerCase(), route.tab);
  ALIAS_TO_TAB.set(route.tab.toLowerCase(), route.tab);
  TAB_TO_PATH.set(route.tab, route.path);
  TAB_TO_SECTION.set(route.tab, route.section);
  for (const alias of route.aliases ?? []) {
    ALIAS_TO_TAB.set(alias.toLowerCase(), route.tab);
  }
}

const clean = (raw: string) =>
  raw
    .replace(/^#/, '')
    .replace(/^\?tab=/, '')
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '');

/** Devolve o id da rota a partir de um endereço, hash, `?tab=` ou apelido antigo. */
export function resolveRoute(raw: string): string {
  const value = clean(raw);
  if (!value) return 'inicio';
  return PATH_TO_TAB.get(`/${value}`) ?? ALIAS_TO_TAB.get(value) ?? 'inicio';
}

/** Endereço público de uma rota. */
export function pathForTab(tab: string): string {
  return TAB_TO_PATH.get(tab) ?? '/';
}

/** Secção do menu a que uma rota pertence. */
export function sectionForTab(tab: string): SectionId {
  if (TAB_TO_SECTION.has(tab)) return TAB_TO_SECTION.get(tab)!;
  const resolved = resolveRoute(tab);
  return TAB_TO_SECTION.get(resolved) ?? 'inicio';
}

const tabsIn = (section: SectionId) =>
  ROUTES.filter((r) => r.section === section).flatMap((r) => [r.tab, ...(r.aliases ?? [])]);

export const COMMUNITY_TABS = tabsIn('comunidade');
export const IMPACT_TABS = tabsIn('impacto');
export const PLATAFORMA_TABS = tabsIn('plataforma');

export const isPlataformaTab = (tab: string): boolean => sectionForTab(tab) === 'plataforma';

/** Rotas que alimentam o breadcrumb do Topbar. */
export const BREADCRUMB_TABS: string[] = [
  ...COMMUNITY_TABS,
  ...IMPACT_TABS,
  ...tabsIn('ia'),
  ...tabsIn('parceiros'),
  ...tabsIn('perfil'),
  ...PLATAFORMA_TABS,
];
