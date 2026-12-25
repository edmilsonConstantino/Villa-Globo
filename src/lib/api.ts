/** Cliente simples da API VILA. O cookie de sessão viaja sozinho (credentials). */

export type Papel = 'cidadao' | 'moderador_comunidade' | 'parceiro' | 'gestor';

export interface AuthUser {
  id: string;
  nome: string;
  handle: string;
  email: string;
  papel: Papel;
  avatar_url: string | null;
  pais_id: string | null;
}

/** Erro da API com o código HTTP (400, 401, 403, 404, 409...). */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    ...options,
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string };

  if (!response.ok) {
    throw new ApiError(data.error ?? 'Não foi possível completar o pedido.', response.status);
  }
  return data as T;
}

export interface DemoAccount {
  email: string;
  nome: string;
  papel: Papel;
}

// ---------- Comunidades ----------
export type CommunityTheme =
  | 'ambiente'
  | 'educacao'
  | 'cultura'
  | 'tecnologia'
  | 'saude'
  | 'direitos_humanos'
  | 'empreendedorismo'
  | 'outros';

export type CommunityState = 'rascunho' | 'pendente' | 'publicado' | 'arquivado' | 'rejeitado';

export interface Community {
  id: string;
  nome: string;
  slug: string;
  tema: CommunityTheme;
  descricao: string | null;
  pais_id: string | null;
  estado: CommunityState;
  criador_id: string;
  criado_em: string;
  atualizado_em: string;
  criador_nome: string;
  pais_nome: string | null;
  pais_slug: string | null;
  pais_iso2: string | null;
  pais_bandeira: string | null;
  membros: number;
  sou_membro: number;
}

export interface CommunityActivity {
  id: string;
  comunidade_id: string;
  perfil_id: string | null;
  perfil_nome: string | null;
  tipo: 'criada' | 'entrou' | 'saiu' | 'aprovada' | 'rejeitada';
  criado_em: string;
}

export interface CreateCommunityInput {
  nome: string;
  tema: CommunityTheme;
  descricao?: string;
  pais_id?: string;
  pais_slug?: string;
  pais_iso2?: string;
}

// ---------- Projetos e impacto ----------
export type ProjectState = CommunityState;

export interface ProjectMetric {
  id: string;
  projeto_id: string;
  territorio_id: string | null;
  nome: string;
  valor: number;
  unidade: string | null;
  medicao_data: string;
  criado_em: string;
  territorio_nome: string | null;
  territorio_iso2: string | null;
  territorio_bandeira: string | null;
}

export interface Project {
  id: string;
  nome: string;
  tema: CommunityTheme;
  descricao: string | null;
  territorio_id: string | null;
  pais_id: string | null;
  objetivo: number | null;
  progresso: number;
  orcamento: number | null;
  estado: ProjectState;
  criador_id: string | null;
  criado_em: string;
  atualizado_em: string;
  criador_nome: string | null;
  territorio_nome: string | null;
  territorio_slug: string | null;
  territorio_iso2: string | null;
  territorio_bandeira: string | null;
  territorio_regiao: string | null;
  medicoes: number;
  valor_total: number;
  metricas?: ProjectMetric[];
}

export interface CreateProjectInput {
  nome: string;
  tema: CommunityTheme;
  descricao?: string;
  objetivo?: number;
  orcamento?: number;
  pais_id?: string;
  pais_slug?: string;
  pais_iso2?: string;
  estado?: 'rascunho' | 'pendente';
}

export interface UpdateProjectInput {
  nome?: string;
  tema?: CommunityTheme;
  descricao?: string;
  objetivo?: number;
  orcamento?: number;
  progresso?: number;
  pais_id?: string;
  pais_slug?: string;
  pais_iso2?: string;
  estado?: ProjectState;
}

export interface CreateMetricInput {
  nome: string;
  valor: number;
  unidade?: string;
  medicao_data?: string;
  pais_iso2?: string;
  pais_slug?: string;
  pais_id?: string;
}

export interface ImpactThemeRow {
  tema: CommunityTheme;
  projetos: number;
  comunidades: number;
  medicoes: number;
  valor_total: number;
}

export interface ImpactTerritoryRow {
  id: string;
  nome: string;
  slug: string;
  iso2: string | null;
  bandeira_url: string | null;
  regiao: string | null;
  projetos: number;
  comunidades: number;
  medicoes: number;
  valor_total: number;
}

export interface ImpactUnitRow {
  unidade: string;
  medicoes: number;
  total: number;
}

export interface ImpactMonthRow {
  mes: string;
  medicoes: number;
  valor_total: number;
  projetos: number;
  medicoes_acumuladas: number;
}

export interface ImpactOverview {
  resumo: {
    projetos_publicados: number;
    comunidades_publicadas: number;
    territorios_com_projetos: number;
    medicoes: number;
    valor_total: number;
  };
  por_tema: ImpactThemeRow[];
  por_territorio: ImpactTerritoryRow[];
  por_unidade: ImpactUnitRow[];
  evolucao: ImpactMonthRow[];
  projetos_destaque: Project[];
}

// ---------- Notícias ----------
export interface NewsArticle {
  id: string;
  titulo: string;
  resumo: string | null;
  corpo: string | null;
  autor_id: string | null;
  tema: CommunityTheme | null;
  territorio_id: string | null;
  estado: ProjectState;
  publicado_em: string | null;
  criado_em: string;
  autor_nome: string | null;
  territorio_nome: string | null;
  territorio_slug: string | null;
  territorio_iso2: string | null;
  territorio_bandeira: string | null;
  territorio_regiao: string | null;
}

export interface CreateNewsInput {
  titulo: string;
  resumo?: string;
  corpo?: string;
  tema?: CommunityTheme;
  pais_id?: string;
  pais_slug?: string;
  pais_iso2?: string;
  estado?: ProjectState;
}

export interface UpdateNewsInput extends Partial<CreateNewsInput> {}

// ---------- Eventos ----------
export interface EventItem {
  id: string;
  titulo: string;
  descricao: string | null;
  comeca_em: string;
  termina_em: string | null;
  local: string | null;
  territorio_id: string | null;
  online_url: string | null;
  estado: ProjectState;
  criado_em: string;
  territorio_nome: string | null;
  territorio_slug: string | null;
  territorio_iso2: string | null;
  territorio_bandeira: string | null;
  territorio_regiao: string | null;
  inscritos: number;
  sou_inscrito: boolean;
  lotacao: number | null;
  vagas: number | null;
  esgotado: boolean;
  modalidade: 'online' | 'presencial' | 'hibrido';
}

export interface EventSignup {
  id: string;
  evento_id: string;
  perfil_id: string;
  estado: 'inscrito' | 'cancelado' | 'compareceu';
  perfil_nome: string;
  perfil_email: string;
  perfil_handle: string;
}

export interface CreateEventInput {
  titulo: string;
  descricao?: string;
  comeca_em: string;
  termina_em?: string;
  local?: string;
  online_url?: string;
  lotacao?: number;
  pais_id?: string;
  pais_slug?: string;
  pais_iso2?: string;
  estado?: ProjectState;
}

// ---------- Parceiros e alianças ----------
export interface Partner {
  id: string;
  nome: string;
  slug: string;
  tipo: string | null;
  pais_id: string | null;
  logo_url: string | null;
  website: string | null;
  descricao: string | null;
  criado_em: string;
  pais_nome: string | null;
  pais_slug: string | null;
  pais_iso2: string | null;
  pais_bandeira: string | null;
  pais_regiao: string | null;
  aliancas: number;
  projetos?: {
    id: string;
    nome: string;
    tema: CommunityTheme;
    estado: ProjectState;
    descricao: string | null;
    alianca_id: string;
    alianca_tipo: string | null;
    territorio_nome: string | null;
    territorio_iso2: string | null;
    territorio_bandeira: string | null;
  }[];
}

export interface CreatePartnerInput {
  nome: string;
  tipo?: string;
  pais_id?: string;
  pais_slug?: string;
  pais_iso2?: string;
  logo_url?: string;
  website?: string;
  descricao?: string;
}

export interface UpdatePartnerInput extends Partial<CreatePartnerInput> {}

export interface Partnership {
  id: string;
  parceiro_id: string;
  projeto_id: string;
  tipo: string | null;
  parceiro_nome: string;
  parceiro_slug: string;
  parceiro_tipo: string | null;
  parceiro_logo: string | null;
  parceiro_website: string | null;
  projeto_nome: string;
  projeto_tema: CommunityTheme;
  projeto_estado: ProjectState;
  territorio_nome: string | null;
  territorio_iso2: string | null;
  territorio_bandeira: string | null;
}

// ---------- Territórios ----------
export interface TerritoryRow {
  id: string;
  kind: string;
  parent_id: string | null;
  nome: string;
  slug: string;
  iso2: string | null;
  bandeira_url: string | null;
  populacao: number | null;
  lat: number | null;
  lng: number | null;
  regiao: string | null;
  comunidades: number;
  projetos: number;
  cidadaos: number;
}

// ---------- Consultas públicas ----------
export interface Inquiry {
  id: string;
  pergunta: string;
  contexto: string | null;
  pais_id: string | null;
  estado: ProjectState;
  abre_em: string;
  fecha_em: string | null;
  criado_em: string;
  pais_nome: string | null;
  pais_slug: string | null;
  pais_iso2: string | null;
  pais_bandeira: string | null;
  opcoes: string[];
  votos: number[];
  total_votos: number;
  meu_voto: number | null;
}

export interface CreateInquiryInput {
  pergunta: string;
  contexto?: string;
  opcoes: string[];
  pais_id?: string;
  pais_slug?: string;
  fecha_em?: string;
  estado?: ProjectState;
}

// ---------- Painel de gestão ----------
export interface AdminNotification {
  id: string;
  destino_id: string;
  destino_nome: string | null;
  tipo: string;
  titulo: string;
  descricao: string | null;
  link: string | null;
  lida: number;
  criado_em: string;
}

export interface AdminUser {
  id: string;
  nome: string;
  handle: string;
  email: string;
  papel: Papel;
  bio: string | null;
  criado_em: string;
  pais_nome: string | null;
  pais_iso2: string | null;
  pais_bandeira: string | null;
  comunidades: number;
  projetos: number;
}

export interface AdminOverview {
  kpis: {
    utilizadores: number;
    comunidades: number;
    comunidades_publicadas: number;
    comunidades_pendentes: number;
    projetos: number;
    projetos_publicados: number;
    projetos_pendentes: number;
    eventos: number;
    eventos_futuros: number;
    artigos: number;
    artigos_publicados: number;
    artigos_pendentes: number;
    parceiros: number;
    aliancas: number;
    consultas: number;
    votos: number;
    medicoes: number;
    valor_total: number;
  };
  por_tema: { tema: CommunityTheme; comunidades: number; projetos: number }[];
  recentes: { tipo: string; titulo: string; detalhe: string | null; criado_em: string }[];
  notificacoes: AdminNotification[];
}

export interface SystemInfo {
  versao_node: string;
  uptime_segundos: number;
  memoria_mb: { rss: number; heap_usado: number; heap_total: number };
  db_caminho: string;
  db_tamanho_bytes: number;
  schema_version: number;
  tabelas: { nome: string; linhas: number }[];
}

export type PlatformSettings = {
  nome_plataforma: string;
  email_suporte: string;
  permitir_registo: string;
  exigir_aprovacao_comunidades: string;
};

// ---------- VILA AI ----------
export interface AiSource {
  tipo: 'projeto' | 'comunidade';
  id: string;
  nome: string;
  tema: CommunityTheme | string;
  link: string;
  detalhe: string;
}

export interface AiReply {
  resposta: string;
  fontes: AiSource[];
  territorio: { id: string; nome: string; slug: string; iso2: string } | null;
  tema: string | null;
  sugestoes: string[];
  conversa_id: string | null;
  guardada: boolean;
}

export const TEMA_LABEL: Record<string, string> = {
  ambiente: 'Ambiente',
  educacao: 'Educação',
  cultura: 'Cultura',
  tecnologia: 'Tecnologia',
  saude: 'Saúde',
  direitos_humanos: 'Direitos Humanos',
  empreendedorismo: 'Empreendedorismo',
  outros: 'Outros',
};

export const api = {
  me: () => request<{ user: AuthUser | null }>('/api/auth/me'),

  demo: () => request<{ password: string; accounts: DemoAccount[] }>('/api/auth/demo'),

  login: (email: string, password: string) =>
    request<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (nome: string, email: string, password: string) =>
    request<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nome, email, password }),
    }),

  logout: () => request<{ ok: true }>('/api/auth/logout', { method: 'POST' }),

  communities: (params: { estado?: CommunityState; tema?: CommunityTheme; pais?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.estado) query.set('estado', params.estado);
    if (params.tema) query.set('tema', params.tema);
    if (params.pais) query.set('pais', params.pais);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: Community[] }>(`/api/communities${suffix}`);
  },

  createCommunity: (input: CreateCommunityInput) =>
    request<{ data: Community }>('/api/communities', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Junta-se a uma comunidade pelo id ou à comunidade geral de um país. */
  joinCommunity: (input: { communityId: string } | { countryCode: string }) =>
    request<{ ok: true; ja_membro?: boolean; criada?: boolean; community: Community }>(
      'communityId' in input
        ? `/api/communities/${input.communityId}/join`
        : '/api/communities/join',
      {
        method: 'POST',
        body: JSON.stringify(
          'communityId' in input ? {} : { pais_iso2: input.countryCode }
        ),
      }
    ),

  leaveCommunity: (communityId: string) =>
    request<{ ok: true; community: Community }>(`/api/communities/${communityId}/leave`, {
      method: 'POST',
    }),

  approveCommunity: (communityId: string) =>
    request<{ data: Community }>(`/api/communities/${communityId}/approve`, {
      method: 'POST',
    }),

  rejectCommunity: (communityId: string) =>
    request<{ data: Community }>(`/api/communities/${communityId}/reject`, {
      method: 'POST',
    }),

  communityActivities: (communityId: string) =>
    request<{ data: CommunityActivity[] }>(`/api/communities/${communityId}/activities`),

  projects: (params: { estado?: ProjectState; tema?: CommunityTheme; pais?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.estado) query.set('estado', params.estado);
    if (params.tema) query.set('tema', params.tema);
    if (params.pais) query.set('pais', params.pais);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: Project[] }>(`/api/projects${suffix}`);
  },

  project: (projectId: string) =>
    request<{ data: Project }>(`/api/projects/${projectId}`),

  createProject: (input: CreateProjectInput) =>
    request<{ data: Project }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateProject: (projectId: string, input: UpdateProjectInput) =>
    request<{ data: Project }>(`/api/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  approveProject: (projectId: string) =>
    request<{ data: Project }>(`/api/projects/${projectId}/approve`, { method: 'POST' }),

  rejectProject: (projectId: string) =>
    request<{ data: Project }>(`/api/projects/${projectId}/reject`, { method: 'POST' }),

  projectMetrics: (projectId: string) =>
    request<{ data: ProjectMetric[] }>(`/api/projects/${projectId}/metrics`),

  addProjectMetric: (projectId: string, input: CreateMetricInput) =>
    request<{ data: ProjectMetric }>(`/api/projects/${projectId}/metrics`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  impact: () => request<{ data: ImpactOverview }>('/api/impact'),

  // ---------- Notícias ----------
  news: (params: { estado?: ProjectState; tema?: CommunityTheme; pais?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.estado) query.set('estado', params.estado);
    if (params.tema) query.set('tema', params.tema);
    if (params.pais) query.set('pais', params.pais);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: NewsArticle[] }>(`/api/news${suffix}`);
  },

  article: (articleId: string) =>
    request<{ data: NewsArticle }>(`/api/news/${articleId}`),

  createArticle: (input: CreateNewsInput) =>
    request<{ data: NewsArticle }>('/api/news', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateArticle: (articleId: string, input: UpdateNewsInput) =>
    request<{ data: NewsArticle }>(`/api/news/${articleId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteArticle: (articleId: string) =>
    request<{ ok: true }>(`/api/news/${articleId}`, { method: 'DELETE' }),

  approveArticle: (articleId: string) =>
    request<{ data: NewsArticle }>(`/api/news/${articleId}/approve`, { method: 'POST' }),

  rejectArticle: (articleId: string) =>
    request<{ data: NewsArticle }>(`/api/news/${articleId}/reject`, { method: 'POST' }),

  // ---------- Eventos ----------
  events: (params: { estado?: ProjectState; pais?: string; futuro?: boolean; tipo?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.estado) query.set('estado', params.estado);
    if (params.pais) query.set('pais', params.pais);
    if (params.futuro) query.set('futuro', '1');
    if (params.tipo) query.set('tipo', params.tipo);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: EventItem[] }>(`/api/events${suffix}`);
  },

  event: (eventId: string) =>
    request<{ data: EventItem }>(`/api/events/${eventId}`),

  createEvent: (input: CreateEventInput) =>
    request<{ data: EventItem }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateEvent: (eventId: string, input: Partial<CreateEventInput>) =>
    request<{ data: EventItem }>(`/api/events/${eventId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteEvent: (eventId: string) =>
    request<{ ok: true }>(`/api/events/${eventId}`, { method: 'DELETE' }),

  signupEvent: (eventId: string) =>
    request<{ data: EventItem }>(`/api/events/${eventId}/signup`, { method: 'POST' }),

  cancelEventSignup: (eventId: string) =>
    request<{ ok: true; data: EventItem }>(`/api/events/${eventId}/signup`, {
      method: 'DELETE',
    }),

  eventSignups: (eventId: string) =>
    request<{ data: EventSignup[] }>(`/api/events/${eventId}/signups`),

  // ---------- Parceiros e alianças ----------
  partners: (params: { tipo?: string; pais?: string; q?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.tipo) query.set('tipo', params.tipo);
    if (params.pais) query.set('pais', params.pais);
    if (params.q) query.set('q', params.q);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: Partner[] }>(`/api/partners${suffix}`);
  },

  partner: (partnerId: string) =>
    request<{ data: Partner }>(`/api/partners/${partnerId}`),

  createPartner: (input: CreatePartnerInput) =>
    request<{ data: Partner }>('/api/partners', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updatePartner: (partnerId: string, input: UpdatePartnerInput) =>
    request<{ data: Partner }>(`/api/partners/${partnerId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deletePartner: (partnerId: string) =>
    request<{ ok: true }>(`/api/partners/${partnerId}`, { method: 'DELETE' }),

  partnerships: (params: { parceiro?: string; projeto?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.parceiro) query.set('parceiro', params.parceiro);
    if (params.projeto) query.set('projeto', params.projeto);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: Partnership[] }>(`/api/partnerships${suffix}`);
  },

  createPartnership: (input: { parceiro_id: string; projeto_id: string; tipo?: string }) =>
    request<{ data: Partnership }>('/api/partnerships', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  deletePartnership: (partnershipId: string) =>
    request<{ ok: true }>(`/api/partnerships/${partnershipId}`, { method: 'DELETE' }),

  // ---------- Territórios ----------
  territories: (params: { kind?: string; parent?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.kind) query.set('kind', params.kind);
    if (params.parent) query.set('parent', params.parent);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: TerritoryRow[] }>(`/api/territories${suffix}`);
  },

  // ---------- Consultas públicas ----------
  inquiries: (params: { estado?: ProjectState; pais?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.estado) query.set('estado', params.estado);
    if (params.pais) query.set('pais', params.pais);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: Inquiry[] }>(`/api/inquiries${suffix}`);
  },

  createInquiry: (input: CreateInquiryInput) =>
    request<{ data: Inquiry }>('/api/inquiries', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateInquiry: (inquiryId: string, input: Partial<CreateInquiryInput>) =>
    request<{ data: Inquiry }>(`/api/inquiries/${inquiryId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteInquiry: (inquiryId: string) =>
    request<{ ok: true }>(`/api/inquiries/${inquiryId}`, { method: 'DELETE' }),

  voteInquiry: (inquiryId: string, opcaoIdx: number) =>
    request<{ data: Inquiry }>(`/api/inquiries/${inquiryId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ opcao_idx: opcaoIdx }),
    }),

  // ---------- Painel de gestão ----------
  adminOverview: () => request<{ data: AdminOverview }>('/api/admin/overview'),

  adminUsers: (params: { papel?: string; q?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.papel) query.set('papel', params.papel);
    if (params.q) query.set('q', params.q);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ data: AdminUser[] }>(`/api/admin/users${suffix}`);
  },

  updateUserRole: (userId: string, papel: Papel) =>
    request<{ data: { id: string; nome: string; papel: Papel } }>(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ papel }),
    }),

  adminNotifications: () => request<{ data: AdminNotification[] }>('/api/admin/notifications'),

  createAdminNotification: (input: { destino_id: string; titulo: string; descricao?: string }) =>
    request<{ data: AdminNotification }>('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  adminReport: (tipo: string) =>
    request<{ data: Record<string, unknown>[] }>(`/api/admin/reports/${tipo}`),

  adminSystem: () => request<{ data: SystemInfo }>('/api/admin/system'),

  adminBackup: () => request<{ ok: true; file: string }>('/api/admin/backup', { method: 'POST' }),

  adminSettings: () => request<{ data: PlatformSettings }>('/api/admin/settings'),

  updateAdminSettings: (settings: Partial<PlatformSettings>) =>
    request<{ data: PlatformSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  updateTerritory: (
    territoryId: string,
    input: { populacao?: number | null; regiao?: string | null }
  ) =>
    request<{ data: TerritoryRow }>(`/api/admin/territories/${territoryId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  // ---------- VILA AI ----------
  ai: (pergunta: string, conversaId?: string | null) =>
    request<{ data: AiReply }>('/api/ai', {
      method: 'POST',
      body: JSON.stringify({ pergunta, conversa_id: conversaId ?? null }),
    }),
};

export const PAPEL_LABEL: Record<Papel, string> = {
  cidadao: 'Cidadã(o) Ativa(o)',
  moderador_comunidade: 'Moderador(a) de Comunidade',
  parceiro: 'Parceiro(a)',
  gestor: 'Gestor(a) da Plataforma',
};
