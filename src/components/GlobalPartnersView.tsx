import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Handshake,
  ArrowRight,
  ChevronRight,
  Plus,
  Users,
  X,
  CheckCircle2,
  Leaf,
  BookOpen,
  HeartPulse,
  Cpu,
  Palette,
  Briefcase,
  Scale,
  Rocket,
  Compass,
  Shield,
  Building2,
  Target,
  Share2,
  Award,
  FileText,
  Megaphone,
  BarChart3,
  Layers,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';
import { BreadcrumbItem } from './Topbar';
import { useTheme } from '../contexts/ThemeContext';
import { useTerritories } from '../lib/territories';
import {
  api,
  type EventItem,
  type Partner,
  type Partnership,
  type Project,
} from '../lib/api';

export interface GlobalPartnersViewProps {
  onNavigateToTab?: (tabId: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onOpenAiAssistant?: () => void;
  onBreadcrumbChange?: (items: BreadcrumbItem[]) => void;
}

interface MapRegion {
  id: string;
  name: string;
  color: string;
  center: [number, number];
}

const MAP_REGIONS: MapRegion[] = [
  { id: 'europa', name: 'Europa', color: '#8DA7E8', center: [15, 52] },
  { id: 'asia', name: 'Ásia', color: '#5F9DE0', center: [90, 45] },
  { id: 'africa', name: 'África', color: '#6FBF94', center: [20, 3] },
  { id: 'america-norte', name: 'América do Norte', color: '#E8A866', center: [-100, 44] },
  { id: 'america-sul', name: 'América do Sul', color: '#F0C070', center: [-60, -14] },
  { id: 'oceania', name: 'Oceania', color: '#9CCFAE', center: [134, -24] },
];

// Grupos de países por continente (nomes do world-atlas 110m)
const CONTINENT_COUNTRIES: Record<string, string[]> = {
  europa: [
    'Iceland', 'Norway', 'Sweden', 'Finland', 'Denmark', 'United Kingdom', 'Ireland', 'Portugal', 'Spain', 'France',
    'Belgium', 'Netherlands', 'Luxembourg', 'Germany', 'Switzerland', 'Austria', 'Italy', 'Czechia', 'Poland',
    'Slovakia', 'Hungary', 'Slovenia', 'Croatia', 'Bosnia and Herz.', 'Serbia', 'Montenegro', 'Kosovo',
    'North Macedonia', 'Macedonia', 'Albania', 'Greece', 'Bulgaria', 'Romania', 'Moldova', 'Ukraine', 'Belarus',
    'Lithuania', 'Latvia', 'Estonia', 'Russia',
  ],
  asia: [
    'China', 'India', 'Japan', 'South Korea', 'North Korea', 'Mongolia', 'Kazakhstan', 'Uzbekistan', 'Turkmenistan',
    'Kyrgyzstan', 'Tajikistan', 'Afghanistan', 'Pakistan', 'Iran', 'Iraq', 'Syria', 'Lebanon', 'Israel', 'Jordan',
    'Saudi Arabia', 'Yemen', 'Oman', 'United Arab Emirates', 'Qatar', 'Kuwait', 'Turkey', 'Türkiye', 'Georgia',
    'Armenia', 'Azerbaijan', 'Bangladesh', 'Nepal', 'Bhutan', 'Myanmar', 'Thailand', 'Laos', 'Vietnam', 'Cambodia',
    'Malaysia', 'Indonesia', 'Philippines', 'Sri Lanka', 'Taiwan',
  ],
  africa: [
    'Morocco', 'Algeria', 'Tunisia', 'Libya', 'Egypt', 'Sudan', 'Chad', 'Niger', 'Mali', 'Mauritania', 'Senegal',
    'Gambia', 'Guinea', 'Guinea-Bissau', 'Sierra Leone', 'Liberia', "Côte d'Ivoire", 'Ghana', 'Togo', 'Benin',
    'Burkina Faso', 'Nigeria', 'Cameroon', 'Central African Rep.', 'South Sudan', 'S. Sudan', 'Ethiopia', 'Eritrea',
    'Djibouti', 'Somalia', 'Kenya', 'Uganda', 'Rwanda', 'Burundi', 'Tanzania', 'Dem. Rep. Congo', 'Congo', 'Gabon',
    'Eq. Guinea', 'Angola', 'Zambia', 'Malawi', 'Mozambique', 'Zimbabwe', 'Botswana', 'Namibia', 'South Africa',
    'Lesotho', 'eSwatini', 'Eswatini', 'Madagascar', 'Cape Verde', 'W. Sahara',
  ],
  'america-norte': [
    'Canada', 'United States of America', 'Mexico', 'Greenland', 'Guatemala', 'Belize', 'Honduras', 'El Salvador',
    'Nicaragua', 'Costa Rica', 'Panama', 'Cuba', 'Haiti', 'Dominican Rep.', 'Jamaica', 'Bahamas',
    'Trinidad and Tobago', 'Puerto Rico',
  ],
  'america-sul': [
    'Brazil', 'Argentina', 'Chile', 'Peru', 'Bolivia', 'Paraguay', 'Uruguay', 'Colombia', 'Venezuela', 'Ecuador',
    'Guyana', 'Suriname', 'Falkland Is.',
  ],
  oceania: ['Australia', 'New Zealand', 'Papua New Guinea', 'Fiji', 'Solomon Is.', 'Vanuatu', 'New Caledonia'],
};

const COLLAB_AREAS = [
  { label: 'Ação Climática', icon: Leaf },
  { label: 'Educação', icon: BookOpen },
  { label: 'Saúde & Bem-estar', icon: HeartPulse },
  { label: 'Tecnologia & Inovação', icon: Cpu },
  { label: 'Inclusão Social', icon: Users },
  { label: 'Cultura & Património', icon: Palette },
  { label: 'Desenvolvimento Econômico', icon: Briefcase },
  { label: 'Direitos Humanos', icon: Scale },
  { label: 'Empreendedorismo', icon: Rocket },
  { label: 'Turismo Sustentável', icon: Compass },
  { label: 'Governança & Transparência', icon: Shield },
  { label: 'Infraestrutura', icon: Building2 },
];

const WHY_PARTNER = [
  { title: 'Impacto real e mensurável', desc: 'Projetos alinhados com os ODS e com resultados concretos.', icon: Target },
  { title: 'Rede global e diversa', desc: 'Conecte-se com organizações, governos e comunidades.', icon: Globe },
  { title: 'Co-criação de soluções', desc: 'Desenvolva iniciativas inovadoras e sustentáveis.', icon: Share2 },
  { title: 'Visibilidade e reconhecimento', desc: 'Destaque o seu trabalho e inspire mudanças globais.', icon: Award },
];

const PARTNER_RESOURCES = [
  { title: 'Guia de Parceiro VILA', desc: 'Documentos e diretrizes', icon: FileText },
  { title: 'Kit de Comunicação', desc: 'Logótipos, templates e materiais', icon: Megaphone },
  { title: 'Relatórios de Impacto', desc: 'Dados, métricas e análises', icon: BarChart3 },
  { title: 'Plataforma de Colaboração', desc: 'Ferramentas e espaços de trabalho', icon: Layers },
];

const MESES_CURTOS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function normalizarRegiao(regiao: string | null): string | null {
  if (!regiao) return null;
  const r = regiao
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (r.includes('europa')) return 'europa';
  if (r.includes('africa')) return 'africa';
  if (r.includes('america do sul')) return 'america-sul';
  if (r.includes('america do norte') || r.includes('caribe') || r.includes('central')) {
    return 'america-norte';
  }
  if (r.includes('asia') || r.includes('medio oriente')) return 'asia';
  if (r.includes('oceania')) return 'oceania';
  return null;
}

function formatarData(value: string): string {
  const [data, hora] = value.split(' ');
  const [ano, mes, dia] = data.split('-').map(Number);
  if (!ano || !mes || !dia) return value;
  const h = hora && hora.slice(0, 5) !== '00:00' ? ` · ${hora.slice(0, 5)}` : '';
  return `${dia} ${MESES[mes - 1] ?? ''} ${ano}${h}`;
}

const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

export const GlobalPartnersView: React.FC<GlobalPartnersViewProps> = ({
  onNavigateToTab,
  onOpenAuth,
  onBreadcrumbChange,
}) => {
  const { isDark } = useTheme();
  const territories = useTerritories();
  const countries = useMemo(() => territories ?? [], [territories]);

  const [partners, setPartners] = useState<Partner[]>([]);
  const [partnerships, setPartnerships] = useState<Partnership[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [mapZoom, setMapZoom] = useState<1 | 2>(1);

  // Form parceiro
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState('Fundação');
  const [countrySlug, setCountrySlug] = useState('');
  const [website, setWebsite] = useState('');
  const [proposalMsg, setProposalMsg] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Gestão de alianças e lista completa
  const [listModalOpen, setListModalOpen] = useState(false);
  const [allianceModalOpen, setAllianceModalOpen] = useState(false);
  const [alliancePartnerId, setAlliancePartnerId] = useState('');
  const [allianceProjectId, setAllianceProjectId] = useState('');
  const [allianceTipo, setAllianceTipo] = useState('Cofinanciamento');
  const [allianceError, setAllianceError] = useState<string | null>(null);
  const [allianceSaving, setAllianceSaving] = useState(false);
  const [managingError, setManagingError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const onBreadcrumbChangeRef = React.useRef(onBreadcrumbChange);
  onBreadcrumbChangeRef.current = onBreadcrumbChange;

  React.useEffect(() => {
    onBreadcrumbChangeRef.current?.([{ label: 'Parceiros Globais' }]);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      api.partners(),
      api.partnerships(),
      api.projects(),
      api.events({ futuro: true }),
    ])
      .then(([partnersRes, partnershipsRes, projectsRes, eventsRes]) => {
        if (!active) return;
        setPartners(partnersRes.data);
        setPartnerships(partnershipsRes.data);
        setProjects(projectsRes.data);
        setEvents(eventsRes.data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Não foi possível carregar os parceiros.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const regionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const partner of partners) {
      const regiao = normalizarRegiao(partner.pais_regiao);
      if (regiao) counts.set(regiao, (counts.get(regiao) ?? 0) + 1);
    }
    return counts;
  }, [partners]);

  const kpiCards = useMemo(() => {
    const paises = new Set(partners.map((p) => p.pais_slug).filter(Boolean)).size;
    const projetosEmParceria = new Set(partnerships.map((pa) => pa.projeto_id)).size;
    const tipos = new Set(partners.map((p) => p.tipo).filter(Boolean)).size;
    return [
      { label: 'Parceiros Registados', value: String(partners.length), icon: Handshake },
      { label: 'Países Representados', value: String(paises), icon: Globe },
      { label: 'Alianças com Projetos', value: String(partnerships.length), icon: Building2 },
      { label: 'Projetos em Parceria', value: String(projetosEmParceria), icon: Briefcase },
      { label: 'Tipos de Parceiro', value: String(tipos), icon: Layers },
    ];
  }, [partners, partnerships]);

  const topActive = useMemo(() => {
    return [...partners]
      .sort((a, b) => b.aliancas - a.aliancas || a.nome.localeCompare(b.nome, 'pt'))
      .slice(0, 5);
  }, [partners]);

  const handlePartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const nome = orgName.trim();
    if (nome.length < 2) {
      setFormError('Escreve o nome da organização.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.createPartner({
        nome,
        tipo: orgType || undefined,
        pais_slug: countrySlug || undefined,
        website: website.trim() || undefined,
        descricao: proposalMsg.trim() || undefined,
      });
      setFormSubmitted(true);
      setReloadKey((k) => k + 1);
      setTimeout(() => {
        setFormSubmitted(false);
        setIsPartnerModalOpen(false);
        setOrgName('');
        setCountrySlug('');
        setWebsite('');
        setProposalMsg('');
      }, 2200);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        setIsPartnerModalOpen(false);
        onOpenAuth?.('login');
      } else {
        setFormError(err instanceof Error ? err.message : 'Não foi possível enviar o parceiro.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAlliance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (allianceSaving) return;
    if (!alliancePartnerId || !allianceProjectId) {
      setAllianceError('Escolhe o parceiro e o projeto.');
      return;
    }
    setAllianceSaving(true);
    setAllianceError(null);
    try {
      await api.createPartnership({
        parceiro_id: alliancePartnerId,
        projeto_id: allianceProjectId,
        tipo: allianceTipo || undefined,
      });
      setAllianceModalOpen(false);
      setAlliancePartnerId('');
      setAllianceProjectId('');
      setReloadKey((k) => k + 1);
      showToast('Aliança criada.');
    } catch (err) {
      setAllianceError(err instanceof Error ? err.message : 'Não foi possível criar a aliança.');
    } finally {
      setAllianceSaving(false);
    }
  };

  const handleDeleteAlliance = async (id: string) => {
    setManagingError(null);
    try {
      await api.deletePartnership(id);
      setReloadKey((k) => k + 1);
      showToast('Aliança removida.');
    } catch (err) {
      setManagingError(err instanceof Error ? err.message : 'Não foi possível remover a aliança.');
    }
  };

  const handleDeletePartner = async (id: string) => {
    setManagingError(null);
    try {
      await api.deletePartner(id);
      setReloadKey((k) => k + 1);
      showToast('Parceiro removido.');
    } catch (err) {
      setManagingError(err instanceof Error ? err.message : 'Não foi possível remover o parceiro.');
    }
  };

  const worldPaths = useMemo(() => {
    const width = 520;
    const height = 270;
    const projection = geoNaturalEarth1().scale(85).translate([width / 2, height / 2 + 8]);
    const pathGen = geoPath(projection);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const topology = worldData as any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const countriesFeature = feature(topology, topology.objects.countries);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ((countriesFeature as any).features || [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((f: any) => {
        const name = f.properties?.name;
        const id = f.id !== undefined && f.id !== null ? String(f.id) : '';
        return name !== 'Antarctica' && name !== 'Fr. S. Antarctic Lands' && id !== '010' && id !== '10' && id !== 'ATA';
      })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((f: any, index: number) => {
        const d = pathGen(f);
        if (!d) return null;
        const name: string = f.properties?.name || '';
        let fill = isDark ? '#334155' : '#E9EEF4';
        for (const region of MAP_REGIONS) {
          if (CONTINENT_COUNTRIES[region.id]?.includes(name)) {
            fill = region.color;
            break;
          }
        }
        return { key: `pg-${f.id ?? index}-${index}`, d, fill };
      })
      .filter(Boolean);
  }, [isDark]);

  const regionBadges = useMemo(() => {
    const projection = geoNaturalEarth1().scale(85).translate([520 / 2, 270 / 2 + 8]);
    return MAP_REGIONS.map((region) => {
      const [x, y] = projection(region.center) || [0, 0];
      return { ...region, x, y, count: regionCounts.get(region.id) ?? 0 };
    });
  }, [regionCounts]);

  return (
    <div className="w-full bg-slate-50 dark:bg-slate-950 min-h-screen text-slate-900 dark:text-slate-50 pb-16 font-sans">
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-4 sm:pt-6 font-sans">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* CONTEÚDO PRINCIPAL (9 colunas) */}
          <div className="xl:col-span-9 space-y-5 min-w-0">

            {/* Cabeçalho */}
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-[#1455AC] text-white flex items-center justify-center shrink-0 shadow-sm border border-blue-950/20">
                <Handshake className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0F172A] dark:text-slate-50 leading-tight">
                  Parceiros Globais
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-normal leading-snug">
                  Juntos, criamos soluções, impulsionamos impacto e construímos um futuro sustentável para todos.
                </p>
              </div>
            </div>

            {loadError && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/50 p-6 text-center space-y-3">
                <p className="text-sm text-rose-600 dark:text-rose-400">{loadError}</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="px-4 py-2 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold cursor-pointer"
                >
                  Tentar novamente
                </button>
              </div>
            )}

            {/* KPIs reais */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {kpiCards.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-3.5 shadow-2xs flex items-start gap-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors last:col-span-2 sm:last:col-span-1"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-[#1455AC] dark:text-blue-400 border border-blue-100/70 dark:border-blue-500/20 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-lg font-black text-[#0F172A] dark:text-slate-50 leading-none tracking-tight">
                        {kpi.value}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-1 leading-tight">
                        {kpi.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Parceiros pelo mundo */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">
                  Parceiros pelo mundo
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4">
                <div className="lg:col-span-8 relative rounded-xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 overflow-hidden">
                  <svg viewBox={mapZoom === 1 ? '0 0 520 270' : '80 40 360 190'} className="w-full h-auto block">
                    <g>
                      {worldPaths.map((p) => (
                        <path
                          key={p!.key}
                          d={p!.d}
                          fill={p!.fill}
                          stroke={isDark ? '#0F172A' : '#FFFFFF'}
                          strokeWidth="0.4"
                          className="transition-opacity hover:opacity-80"
                        />
                      ))}
                    </g>
                    {regionBadges.map((r) => (
                      <g key={`badge-${r.id}`}>
                        <circle cx={r.x} cy={r.y} r="13" fill="#1455AC" stroke="#FFFFFF" strokeWidth="1.5" />
                        <text x={r.x} y={r.y + 3.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#FFFFFF">
                          {r.count}
                        </text>
                      </g>
                    ))}
                  </svg>

                  <div className="absolute bottom-3 left-3 flex flex-col rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setMapZoom((z) => (z === 1 ? 2 : 1))}
                      className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-base leading-none"
                      title="Ampliar"
                    >
                      +
                    </button>
                    <div className="h-px bg-slate-200 dark:bg-slate-700" />
                    <button
                      type="button"
                      onClick={() => setMapZoom(1)}
                      className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-base leading-none"
                      title="Reduzir"
                    >
                      −
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-col justify-center gap-2">
                  {regionBadges.map((r) => (
                    <div key={r.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                      <span className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
                        {r.name}
                      </span>
                      <span className="font-bold text-[#0F172A] dark:text-slate-50 font-mono">{r.count}</span>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => onNavigateToTab && onNavigateToTab('explorar')}
                    className="mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#1455AC] dark:text-blue-400 hover:bg-blue-50/60 dark:hover:bg-blue-500/10 hover:border-blue-200 transition-all cursor-pointer"
                  >
                    <span>Ver mapa interativo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Parceiros em destaque */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">
                  Parceiros em destaque
                </h2>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setIsPartnerModalOpen(true);
                    }}
                    className="text-[11px] sm:text-xs font-bold text-white bg-[#1455AC] hover:bg-[#0F448A] px-3 py-1.5 rounded-lg cursor-pointer inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setListModalOpen(true)}
                    className="text-[11px] sm:text-xs font-bold text-[#1455AC] dark:text-blue-400 hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <span>Ver todos</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {loading ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-4">A carregar parceiros…</p>
              ) : partners.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-4">
                  Ainda não há parceiros registados. Usa “Adicionar” para criar o primeiro.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
                  {partners.slice(0, 6).map((partner) => (
                    <div
                      key={partner.id}
                      className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 hover:border-blue-200 dark:hover:border-blue-500/30 hover:shadow-2xs p-3 flex items-center gap-3 transition-all"
                    >
                      {partner.logo_url ? (
                        <img
                          src={partner.logo_url}
                          alt={partner.nome}
                          className="w-11 h-11 rounded-xl object-cover shrink-0 bg-white"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-[#1455AC] text-white text-xs font-black flex items-center justify-center shrink-0">
                          {iniciais(partner.nome)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 leading-tight truncate">
                          {partner.nome}
                        </h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {partner.tipo ?? 'Parceiro'}
                          {partner.pais_nome
                            ? ` · ${partner.pais_bandeira ?? ''} ${partner.pais_nome}`
                            : ''}
                        </p>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                          {partner.aliancas} {partner.aliancas === 1 ? 'aliança' : 'alianças'}
                        </p>
                      </div>
                      {partner.website && (
                        <a
                          href={partner.website}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#1455AC] hover:bg-white dark:hover:bg-slate-900 shrink-0"
                          title="Abrir website"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Projetos em parceria | Áreas de colaboração | Por que ser parceiro */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Projetos em parceria (alianças reais) */}
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">
                    Projetos em parceria
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setAllianceError(null);
                      setAllianceModalOpen(true);
                    }}
                    className="text-[11px] font-bold text-[#1455AC] dark:text-blue-400 hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <span>Nova aliança</span>
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <div className="mt-3 space-y-2.5 flex-1">
                  {partnerships.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Sem alianças registadas.
                    </p>
                  ) : (
                    partnerships.slice(0, 6).map((alianca) => (
                      <div
                        key={alianca.id}
                        className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-100/70 dark:border-blue-500/20 text-[#1455AC] flex items-center justify-center shrink-0 text-[10px] font-black">
                          {iniciais(alianca.parceiro_nome)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 leading-tight truncate">
                            {alianca.projeto_nome}
                          </h4>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {alianca.parceiro_nome}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {alianca.tipo && (
                            <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap bg-blue-50 dark:bg-blue-500/10 text-[#1455AC] dark:text-blue-400 border border-blue-200 dark:border-blue-500/20">
                              {alianca.tipo}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {alianca.territorio_bandeira ?? ''} {alianca.territorio_nome ?? 'Global'}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {partnerships.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAllianceModalOpen(true)}
                    className="mt-3 w-full py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>Gerir alianças ({partnerships.length})</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Áreas de colaboração */}
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">
                    Áreas de colaboração
                  </h2>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-3 flex-1">
                  {COLLAB_AREAS.map((area) => {
                    const Icon = area.icon;
                    return (
                      <div
                        key={area.label}
                        className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:bg-blue-50/60 dark:hover:bg-blue-500/10 hover:border-blue-100 dark:hover:border-blue-500/30 transition-all p-2 flex flex-col items-center justify-center text-center gap-1.5 cursor-default"
                        title={area.label}
                      >
                        <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 text-[#1455AC] dark:text-blue-400 flex items-center justify-center shadow-2xs">
                          <Icon className="w-4 h-4" strokeWidth={1.9} />
                        </div>
                        <span className="text-[9px] font-semibold text-slate-600 dark:text-slate-300 leading-tight">
                          {area.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setIsPartnerModalOpen(true);
                  }}
                  className="mt-3 w-full py-2.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 text-xs font-bold text-[#1455AC] dark:text-blue-400 hover:bg-blue-100/70 dark:hover:bg-blue-500/20 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Propor nova colaboração</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Por que ser parceiro da VILA? */}
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">
                    Por que ser parceiro da VILA?
                  </h2>
                </div>

                <div className="mt-3 space-y-3.5 flex-1">
                  {WHY_PARTNER.map((w) => {
                    const Icon = w.icon;
                    return (
                      <div key={w.title} className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-100/70 dark:border-blue-500/20 text-[#1455AC] dark:text-blue-400 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" strokeWidth={1.9} />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 leading-tight">{w.title}</h4>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">{w.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setIsPartnerModalOpen(true);
                  }}
                  className="mt-4 w-full py-2.5 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold shadow-xs transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Tornar-se parceiro</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* BARRA LATERAL DIREITA */}
          <aside className="xl:col-span-3 space-y-5 min-w-0">
            {/* Parceiros mais ativos */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">Parceiros mais ativos</h2>
              </div>

              {topActive.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">Sem parceiros registados.</p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {topActive.map((p, index) => (
                    <div key={p.id} className="flex items-center gap-2.5">
                      <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 w-3 text-center shrink-0">{index + 1}</span>
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#1455AC] dark:text-blue-400 flex items-center justify-center shrink-0 text-[10px] font-black">
                        {iniciais(p.nome)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 leading-tight truncate">{p.nome}</h4>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500">
                          {p.aliancas} {p.aliancas === 1 ? 'aliança' : 'alianças'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Próximos eventos para parceiros (banco) */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">Próximos eventos para parceiros</h2>
                <button
                  type="button"
                  onClick={() => onNavigateToTab && onNavigateToTab('eventos')}
                  className="text-[11px] font-bold text-[#1455AC] dark:text-blue-400 hover:underline cursor-pointer inline-flex items-center gap-1"
                >
                  <span>Ver todos</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {events.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">Sem eventos futuros.</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {events.slice(0, 3).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onNavigateToTab && onNavigateToTab('eventos')}
                      className="w-full flex items-center gap-3 text-left cursor-pointer"
                    >
                      <div className="w-11 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100/70 dark:border-blue-500/20 text-center shrink-0">
                        <span className="block text-sm font-black text-[#1455AC] dark:text-blue-400 leading-none">
                          {ev.comeca_em.slice(8, 10)}
                        </span>
                        <span className="block text-[8.5px] font-bold text-[#1455AC] dark:text-blue-400 uppercase mt-0.5">
                          {MESES_CURTOS[Number(ev.comeca_em.slice(5, 7)) - 1] ?? ''}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 leading-tight truncate">{ev.titulo}</h4>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                          {formatarData(ev.comeca_em)} · {ev.local ?? 'Online'}
                        </p>
                      </div>
                      <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded shrink-0 bg-blue-50 dark:bg-blue-500/10 text-[#1455AC] dark:text-blue-400 border border-blue-200 dark:border-blue-500/20 uppercase">
                        {ev.modalidade}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Recursos para parceiros */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">Recursos para parceiros</h2>
              </div>

              <div className="mt-3 space-y-1.5">
                {PARTNER_RESOURCES.map((res) => {
                  const Icon = res.icon;
                  return (
                    <div
                      key={res.title}
                      className="w-full flex items-center gap-3 p-2 rounded-xl"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-100/70 dark:border-blue-500/20 text-[#1455AC] dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" strokeWidth={1.9} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 leading-tight">
                          {res.title}
                        </h4>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">{res.desc}</p>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Modal: criar/associar parceiro */}
      {isPartnerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150 font-sans">
          <div className="bg-white dark:bg-slate-900 rounded-xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 font-sans max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 font-sans">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-sans">
                  Candidatura de Parceria Institucional
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                  Junte-se à rede global de cooperação da plataforma VILA
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPartnerModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formSubmitted ? (
              <div className="py-8 text-center space-y-3 font-sans">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold text-slate-900 dark:text-slate-50 font-sans">
                  Parceiro registado!
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto font-sans">
                  A organização já aparece na lista de parceiros da plataforma.
                </p>
              </div>
            ) : (
              <form onSubmit={handlePartnerSubmit} className="space-y-3">
                {formError && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-900/40 rounded-xl px-3 py-2">
                    {formError}
                  </p>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nome da Organização / Instituição *
                  </label>
                  <input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Ex: Fundação Oceano Vivo"
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Tipo de Organização
                    </label>
                    <select
                      value={orgType}
                      onChange={(e) => setOrgType(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-700 dark:text-slate-200"
                    >
                      <option value="Fundação">Fundação Filantrópica</option>
                      <option value="Universidade">Universidade / Pesquisa</option>
                      <option value="Governo">Governo / Município</option>
                      <option value="Empresa B">Empresa B / Privada</option>
                      <option value="ONG">ONG Internacional</option>
                      <option value="Multilateral">Agência Multilateral</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      País Sede
                    </label>
                    <select
                      value={countrySlug}
                      onChange={(e) => setCountrySlug(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-700 dark:text-slate-200"
                    >
                      <option value="">Sem país definido</option>
                      {countries.map((country) => (
                        <option key={country.id} value={country.slug}>
                          {country.bandeira_url ? `${country.bandeira_url} ` : ''}
                          {country.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Website
                  </label>
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://organizacao.org"
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Descrição / Áreas de Interesse
                  </label>
                  <textarea
                    rows={3}
                    value={proposalMsg}
                    onChange={(e) => setProposalMsg(e.target.value)}
                    placeholder="Descreva brevemente como a sua instituição pretende colaborar com as comunidades da VILA..."
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPartnerModalOpen(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'A enviar…' : 'Submeter Proposta'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: todos os parceiros */}
      {listModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs font-sans"
          onClick={() => setListModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Todos os parceiros ({partners.length})
              </h3>
              <button
                type="button"
                onClick={() => setListModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {managingError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-900/40 rounded-xl px-3 py-2">
                {managingError}
              </p>
            )}

            <div className="overflow-y-auto flex-1 space-y-2">
              {partners.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Sem parceiros registados.</p>
              ) : (
                partners.map((partner) => (
                  <div
                    key={partner.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#1455AC] text-white text-[10px] font-black flex items-center justify-center shrink-0">
                      {iniciais(partner.nome)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                        {partner.nome}
                      </h4>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {partner.tipo ?? 'Parceiro'}
                        {partner.pais_nome ? ` · ${partner.pais_bandeira ?? ''} ${partner.pais_nome}` : ''}
                        {` · ${partner.aliancas} ${partner.aliancas === 1 ? 'aliança' : 'alianças'}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePartner(partner.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Remover parceiro"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: alianças com projetos */}
      {allianceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs font-sans"
          onClick={() => setAllianceModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  Alianças com projetos
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Liga um parceiro a um projeto publicado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAllianceModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {managingError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-900/40 rounded-xl px-3 py-2">
                {managingError}
              </p>
            )}

            <form onSubmit={handleCreateAlliance} className="space-y-3 shrink-0">
              {allianceError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-900/40 rounded-xl px-3 py-2">
                  {allianceError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Parceiro
                  </label>
                  <select
                    value={alliancePartnerId}
                    onChange={(e) => setAlliancePartnerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-700 dark:text-slate-200"
                  >
                    <option value="">Escolher…</option>
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Projeto
                  </label>
                  <select
                    value={allianceProjectId}
                    onChange={(e) => setAllianceProjectId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-700 dark:text-slate-200"
                  >
                    <option value="">Escolher…</option>
                    {projects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de aliança
                  </label>
                  <input
                    type="text"
                    value={allianceTipo}
                    onChange={(e) => setAllianceTipo(e.target.value)}
                    placeholder="Ex: Cofinanciamento"
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={allianceSaving}
                  className="px-4 py-2 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{allianceSaving ? 'A criar…' : 'Criar aliança'}</span>
                </button>
              </div>
              {projects.length === 0 && (
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  Não há projetos publicados. Publica um projeto primeiro para criar alianças.
                </p>
              )}
            </form>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-3 overflow-y-auto flex-1 space-y-2">
              {partnerships.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Sem alianças registadas.</p>
              ) : (
                partnerships.map((alianca) => (
                  <div
                    key={alianca.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800"
                  >
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                        {alianca.projeto_nome}
                      </h4>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {alianca.parceiro_nome}
                        {alianca.tipo ? ` · ${alianca.tipo}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAlliance(alianca.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Remover aliança"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2 rounded-full text-xs font-medium shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 font-sans">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};

export default GlobalPartnersView;
