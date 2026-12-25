import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LineChart, DonutChart, LineSeries, DonutSlice } from './admin/MiniCharts';
import {
  api,
  ApiError,
  type CommunityTheme,
  type ImpactOverview,
  type Project,
  type ProjectMetric,
} from '../lib/api';
import { useTerritories } from '../lib/territories';
import {
  Globe,
  Leaf,
  GraduationCap,
  HeartPulse,
  Rocket,
  Palette,
  ArrowRight,
  Check,
  Plus,
  Users,
  BookOpen,
  Sparkles,
  Target,
  X,
  Info,
  Cpu,
} from 'lucide-react';

export interface MainImpactGlobalViewProps {
  onNavigateToCategory?: (category: string) => void;
  onNavigateToTab?: (tabId: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onOpenAiAssistant?: () => void;
  onOpenMobileMenu?: () => void;
}

interface ThemeMeta {
  label: string;
  color: string;
  icon: React.ReactNode;
  softBg: string;
  category: string | null;
}

const THEME_META: Record<CommunityTheme, ThemeMeta> = {
  ambiente: {
    label: 'Ambiente',
    color: '#3F7E44',
    icon: <Leaf className="w-4 h-4" />,
    softBg: 'bg-blue-50 text-[#1455AC] dark:bg-blue-500/10 dark:text-blue-400',
    category: 'ambiente',
  },
  educacao: {
    label: 'Educação',
    color: '#C5192D',
    icon: <GraduationCap className="w-4 h-4" />,
    softBg: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
    category: 'educacao',
  },
  cultura: {
    label: 'Cultura',
    color: '#D97706',
    icon: <Palette className="w-4 h-4" />,
    softBg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
    category: 'cultura',
  },
  tecnologia: {
    label: 'Tecnologia',
    color: '#0891B2',
    icon: <Cpu className="w-4 h-4" />,
    softBg: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/10 dark:text-cyan-400',
    category: 'tecnologia',
  },
  saude: {
    label: 'Saúde',
    color: '#E11D48',
    icon: <HeartPulse className="w-4 h-4" />,
    softBg: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
    category: 'saude',
  },
  direitos_humanos: {
    label: 'Direitos Humanos',
    color: '#7C3AED',
    icon: <Users className="w-4 h-4" />,
    softBg: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400',
    category: 'direitos-humanos',
  },
  empreendedorismo: {
    label: 'Empreendedorismo',
    color: '#EA580C',
    icon: <Rocket className="w-4 h-4" />,
    softBg: 'bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400',
    category: 'empreendedorismo',
  },
  outros: {
    label: 'Outros',
    color: '#64748B',
    icon: <Globe className="w-4 h-4" />,
    softBg: 'bg-slate-100 text-slate-600 dark:bg-slate-700/40 dark:text-slate-300',
    category: null,
  },
};

const THEMES: CommunityTheme[] = [
  'ambiente',
  'educacao',
  'cultura',
  'tecnologia',
  'saude',
  'direitos_humanos',
  'empreendedorismo',
  'outros',
];

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const numero = (value: number) =>
  new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(value);

const mesLabel = (mes: string) => {
  const [ano, m] = mes.split('-');
  return `${MESES_CURTOS[Number(m) - 1] ?? m}/${String(ano).slice(2)}`;
};

// Ações que Fazem a Diferença (texto fixo de navegação, sem números)
const ACTIONS = [
  { title: 'Apoie iniciativas de impacto', desc: 'Descubra projetos para apoiar', icon: Leaf, bg: 'bg-blue-50 text-[#1455AC] dark:bg-blue-500/10 dark:text-blue-400' },
  { title: 'Partilhe conhecimento', desc: 'Ajude a inspirar e transformar', icon: BookOpen, bg: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400' },
  { title: 'Participe na comunidade', desc: 'Colabore em ações globais', icon: Users, bg: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400' },
  { title: 'Meça o seu impacto', desc: 'Acompanhe e gere resultados', icon: Target, bg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400' },
];

export const MainImpactGlobalView: React.FC<MainImpactGlobalViewProps> = ({
  onNavigateToCategory,
  onNavigateToTab,
  onOpenAuth,
  onOpenAiAssistant,
}) => {
  const [overview, setOverview] = useState<ImpactOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const [launchOpen, setLaunchOpen] = useState(false);
  const [formNome, setFormNome] = useState('');
  const [formTema, setFormTema] = useState<CommunityTheme>('ambiente');
  const [formPais, setFormPais] = useState('');
  const [formDescricao, setFormDescricao] = useState('');
  const [formObjetivo, setFormObjetivo] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [projectMetrics, setProjectMetrics] = useState<ProjectMetric[]>([]);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  const territories = useTerritories();
  const countries = useMemo(() => territories ?? [], [territories]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    api
      .impact()
      .then((res) => {
        if (active) setOverview(res.data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Não foi possível carregar o impacto.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const abrirProjeto = (projeto: Project) => {
    setSelectedProject(projeto);
    setProjectMetrics([]);
    setMetricsError(null);
    setMetricsLoading(true);
    api
      .projectMetrics(projeto.id)
      .then((res) => setProjectMetrics(res.data))
      .catch((err) => {
        setMetricsError(err instanceof Error ? err.message : 'Não foi possível ler as medições.');
      })
      .finally(() => setMetricsLoading(false));
  };

  const resetForm = () => {
    setFormNome('');
    setFormTema('ambiente');
    setFormPais('');
    setFormDescricao('');
    setFormObjetivo('');
    setFormError(null);
  };

  const handleLaunchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const nome = formNome.trim();
    if (nome.length < 2) {
      setFormError('Escreve o título da iniciativa.');
      return;
    }
    const objetivo = formObjetivo.trim() ? Number(formObjetivo.replace(',', '.')) : undefined;
    if (objetivo !== undefined && (!Number.isFinite(objetivo) || objetivo < 0)) {
      setFormError('A meta tem de ser um número positivo.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await api.createProject({
        nome,
        tema: formTema,
        descricao: formDescricao.trim() || undefined,
        pais_iso2: formPais || undefined,
        objetivo,
        estado: 'pendente',
      });
      setLaunchOpen(false);
      resetForm();
      showToast('Projeto enviado para moderação.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setLaunchOpen(false);
        onOpenAuth?.('login');
      } else {
        setFormError(err instanceof Error ? err.message : 'Não foi possível enviar o projeto.');
      }
    } finally {
      setSaving(false);
    }
  };

  const resumo = overview?.resumo;
  const kpis = resumo
    ? [
        {
          value: numero(resumo.projetos_publicados),
          label: 'Projetos publicados',
          icon: Leaf,
          iconBg: 'bg-blue-50 text-[#1455AC] dark:bg-blue-500/10 dark:text-blue-400',
        },
        {
          value: numero(resumo.territorios_com_projetos),
          label: 'Territórios com projetos',
          icon: Globe,
          iconBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400',
        },
        {
          value: numero(resumo.comunidades_publicadas),
          label: 'Comunidades publicadas',
          icon: Users,
          iconBg: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400',
        },
        {
          value: numero(resumo.medicoes),
          label: 'Medições de impacto',
          icon: Target,
          iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
        },
      ]
    : [];

  const temasComDados = (overview?.por_tema ?? []).filter(
    (t) => t.projetos > 0 || t.comunidades > 0
  );
  const temasComProjetos = temasComDados.filter((t) => t.projetos > 0);
  const totalProjetosPorTema = temasComProjetos.reduce((a, t) => a + t.projetos, 0);

  const temaSlices: DonutSlice[] = temasComProjetos.map((t) => ({
    label: THEME_META[t.tema].label,
    value: t.projetos,
    color: THEME_META[t.tema].color,
  }));

  const evolucao = overview?.evolucao ?? [];
  const evolucaoSeries: LineSeries[] = [
    {
      name: 'Medições acumuladas',
      color: '#1455AC',
      values: evolucao.map((e) => e.medicoes_acumuladas),
    },
  ];
  const temMedicoes = (resumo?.medicoes ?? 0) > 0;
  const projetosDestaque = overview?.projetos_destaque ?? [];
  const territorios = overview?.por_territorio ?? [];

  return (
    <div className="min-h-screen bg-[#F4F7FB] dark:bg-slate-950">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F172A] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-bottom-4">
          <Check className="w-5 h-5 text-emerald-400" />
          <span className="text-sm font-semibold">{toast}</span>
        </div>
      )}

      <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-5">
        {/* 1. CABEÇALHO */}
        <section id="impacto-global-header" className="flex items-center justify-between gap-6">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-[#1455AC] text-white flex items-center justify-center shrink-0 shadow-sm border border-blue-950/20">
              <Leaf className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.4} />
            </div>
            <div className="flex flex-col min-w-0">
              <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-slate-50 tracking-tight leading-tight">
                Impacto Global
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 font-normal leading-snug max-w-lg">
                Acompanhe o impacto das iniciativas, projetos e ações que estão a transformar o mundo em direção a um futuro melhor.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setLaunchOpen(true);
            }}
            id="btn-lancar-iniciativa-global"
            className="hidden md:inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs sm:text-sm font-bold shadow-xs hover:shadow-sm transition-all cursor-pointer shrink-0"
          >
            <span>Lançar Iniciativa</span>
            <Plus className="w-4 h-4 stroke-[2.8]" />
          </button>
        </section>

        {loading && !overview ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
            A carregar dados de impacto…
          </div>
        ) : loadError && !overview ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/50 p-8 text-center flex flex-col items-center gap-3">
            <p className="text-sm text-rose-600 dark:text-rose-400 font-semibold">{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="px-4 py-2 rounded-xl bg-[#1455AC] text-white text-xs font-bold"
            >
              Tentar novamente
            </button>
          </div>
        ) : overview ? (
          <>
            {loadError && (
              <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-3 text-xs text-amber-800 dark:text-amber-300">
                {loadError}
              </div>
            )}

            {/* Linha principal: conteúdo + sidebar */}
            <div className="flex flex-col xl:flex-row gap-5 items-start w-full">
              <main className="flex-1 min-w-0 flex flex-col gap-5 w-full">
                {/* 2. KPIs DO TOPO (dados da API) */}
                <section id="impacto-global-top-metrics">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {kpis.map((m) => {
                      const Icon = m.icon;
                      return (
                        <div
                          key={m.label}
                          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 shadow-2xs flex items-center gap-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                        >
                          <div className={`w-11 h-11 rounded-xl ${m.iconBg} flex items-center justify-center shrink-0`}>
                            <Icon className="w-5 h-5" strokeWidth={2} />
                          </div>
                          <div className="min-w-0">
                            <span className="block text-lg font-black text-[#0F172A] dark:text-slate-50 leading-none">
                              {m.value}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-1 leading-tight" title={m.label}>
                              {m.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 3. ÁREAS DE IMPACTO (temas com projetos/comunidades) */}
                <section id="areas-de-impacto-main" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 shadow-2xs flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">
                        Áreas de Impacto
                      </h3>
                      <Info className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateToCategory && onNavigateToCategory('mais')}
                      className="text-[11px] sm:text-xs font-bold text-[#1455AC] hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <span>Ver todas as áreas</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {temasComDados.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                      Ainda não há projetos nem comunidades publicados. As áreas de impacto aparecem aqui quando forem publicados.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 pt-1">
                      {temasComDados.map((t) => {
                        const meta = THEME_META[t.tema];
                        return (
                          <button
                            key={t.tema}
                            type="button"
                            disabled={!meta.category}
                            onClick={() => meta.category && onNavigateToCategory?.(meta.category)}
                            className="rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-blue-50/60 dark:hover:bg-blue-500/10 hover:border-[#1455AC] hover:shadow-sm active:scale-[0.97] transition-all duration-150 py-2.5 px-2 flex flex-col items-center text-center cursor-pointer group disabled:cursor-default disabled:hover:border-slate-200 disabled:hover:bg-white dark:disabled:hover:bg-slate-800/60"
                          >
                            <div className={`w-9 h-9 rounded-full ${meta.softBg} flex items-center justify-center mb-1.5 group-hover:scale-110 transition-transform`}>
                              {meta.icon}
                            </div>
                            <span className="text-[11.5px] font-bold text-[#0F172A] dark:text-slate-50 leading-tight">
                              {meta.label}
                            </span>
                            <span className="text-[9.5px] text-slate-400 dark:text-slate-500 mt-0.5 whitespace-nowrap">
                              {t.projetos} {t.projetos === 1 ? 'projeto' : 'projetos'}
                              {t.comunidades > 0 && (
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                  {' '}· {t.comunidades} {t.comunidades === 1 ? 'com.' : 'com.'}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* 4. IMPACTO POR TEMA + EVOLUÇÃO */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  <section id="impacto-por-tema" className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs flex flex-col gap-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight leading-snug">
                        Impacto por tema
                      </h3>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        Projetos publicados e medições registadas por tema.
                      </p>
                    </div>

                    {temasComProjetos.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
                        Ainda não há projetos publicados para mostrar por tema.
                      </p>
                    ) : (
                      <div className="flex flex-col md:flex-row md:items-center gap-5">
                        <div className="relative shrink-0 self-center md:self-auto">
                          <DonutChart
                            slices={temaSlices}
                            size={148}
                            thickness={24}
                            centerLabel={numero(totalProjetosPorTema)}
                            centerSub="Projetos"
                            hideLegend
                          />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                          {temasComProjetos.map((t) => {
                            const meta = THEME_META[t.tema];
                            const max = Math.max(...temasComProjetos.map((x) => x.projetos), 1);
                            return (
                              <div key={t.tema} className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ background: meta.color }}
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                                      {meta.label}
                                    </span>
                                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                                      {t.projetos} {t.projetos === 1 ? 'projeto' : 'projetos'}
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-1 overflow-hidden">
                                    <div
                                      className="h-full rounded-full transition-all duration-500"
                                      style={{
                                        width: `${(t.projetos / max) * 100}%`,
                                        background: meta.color,
                                      }}
                                    />
                                  </div>
                                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                                    {t.medicoes} {t.medicoes === 1 ? 'medição' : 'medições'}
                                    {t.comunidades > 0 &&
                                      ` · ${t.comunidades} ${t.comunidades === 1 ? 'comunidade' : 'comunidades'}`}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>

                  <section id="impact-evolution-main" className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 shadow-2xs flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">
                        Evolução do Impacto Global
                      </h3>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1">
                        Últimos 12 meses
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-3xl font-black text-[#1455AC] dark:text-blue-400 leading-none">
                        {numero(resumo?.medicoes ?? 0)}
                      </span>
                      <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
                        {resumo?.medicoes === 1 ? 'medição acumulada' : 'medições acumuladas'}
                      </span>
                    </div>

                    {temMedicoes ? (
                      <div className="flex-1 min-h-[170px]">
                        <LineChart
                          series={evolucaoSeries}
                          labels={evolucao.map((e) => mesLabel(e.mes))}
                          height={190}
                          yTicks={4}
                          formatY={(v) => numero(Math.round(v))}
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-8">
                        Ainda não há medições de impacto. Quando um projeto publicado registar uma medição, ela aparece aqui.
                      </p>
                    )}
                  </section>
                </div>

                {/* 5. PROJETOS DE IMPACTO EM DESTAQUE */}
                <section id="projetos-em-destaque-main" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 shadow-2xs flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-50 tracking-tight">
                      Projetos de Impacto em Destaque
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNavigateToCategory && onNavigateToCategory('ambiente')}
                      className="text-[11px] sm:text-xs font-bold text-[#1455AC] hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <span>Ver todos os projetos</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {projetosDestaque.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                      Ainda não há projetos publicados. Cria um projeto e envia-o para moderação.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-1">
                      {projetosDestaque.map((proj) => {
                        const meta = THEME_META[proj.tema];
                        return (
                          <article
                            key={proj.id}
                            onClick={() => abrirProjeto(proj)}
                            className="rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 hover:shadow-xs hover:border-slate-200 dark:hover:border-slate-700 transition-all cursor-pointer group flex flex-col"
                          >
                            <div className="p-3 flex-1 min-w-0">
                              <span
                                className="inline-block text-[8.5px] font-bold px-1.5 py-0.5 rounded text-white"
                                style={{ background: meta.color }}
                              >
                                {meta.label}
                              </span>
                              <h4 className="text-[11.5px] font-bold text-[#0F172A] dark:text-slate-50 leading-snug mt-1.5 group-hover:text-[#1455AC] dark:group-hover:text-blue-400 transition-colors">
                                {proj.nome}
                              </h4>
                              {proj.descricao && (
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 line-clamp-2">
                                  {proj.descricao}
                                </p>
                              )}
                              <div className="flex items-center gap-2 mt-1.5 text-[9px] text-slate-400 dark:text-slate-500 font-medium">
                                <Globe className="w-3 h-3" />
                                <span>{proj.territorio_nome ?? 'Global'}</span>
                                <span>
                                  {proj.medicoes} {proj.medicoes === 1 ? 'medição' : 'medições'}
                                </span>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* 6. CTA FINAL */}
                <section
                  id="cta-impacto-global-final"
                  className="rounded-2xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-900/40 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-white dark:bg-slate-900 border border-blue-100 dark:border-blue-800 text-[#1455AC] dark:text-blue-400 flex items-center justify-center shrink-0 shadow-xs">
                      <Leaf className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-black text-[#0F172A] dark:text-slate-50">
                        Pequenas ações, grande impacto.
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Juntos, estamos a construir um mundo melhor para hoje e para as próximas gerações.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setLaunchOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs sm:text-sm font-bold shadow-xs hover:shadow-sm transition-all cursor-pointer shrink-0"
                  >
                    <span>Explorar oportunidades de impacto</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.4]" />
                  </button>
                </section>
              </main>

              {/* BARRA LATERAL DIREITA */}
              <aside className="hidden xl:flex w-[300px] shrink-0 flex-col gap-4">
                {/* Territórios com impacto (dados da API) */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 shadow-2xs flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-xs font-bold text-[#0F172A] dark:text-slate-50">Territórios com impacto</h3>
                    <button
                      type="button"
                      onClick={() => onNavigateToTab?.('explorar')}
                      className="text-[11px] font-bold text-[#1455AC] hover:underline cursor-pointer inline-flex items-center gap-0.5"
                    >
                      <span>Explorar</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  {territorios.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 py-2">
                      Ainda não há territórios com projetos publicados.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-700">
                      {territorios.slice(0, 5).map((t) => (
                        <div key={t.id} className="py-2.5 flex items-center gap-3 px-1 -mx-1 rounded-lg">
                          <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-base">
                            {t.bandeira_url ? (
                              <img
                                src={t.bandeira_url}
                                alt={t.nome}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <Globe className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 leading-snug truncate">
                              {t.nome}
                            </h4>
                            <p className="text-[10.5px] text-slate-600 dark:text-slate-400 leading-tight mt-0.5">
                              {t.projetos} {t.projetos === 1 ? 'projeto' : 'projetos'} ·{' '}
                              {t.medicoes} {t.medicoes === 1 ? 'medição' : 'medições'}
                            </p>
                            {t.comunidades > 0 && (
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                {t.comunidades} {t.comunidades === 1 ? 'comunidade' : 'comunidades'}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Ações que Fazem a Diferença */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 shadow-2xs flex flex-col gap-2">
                  <h3 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 pb-1 border-b border-slate-100 dark:border-slate-800">
                    Ações que Fazem a Diferença
                  </h3>

                  <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-700">
                    {ACTIONS.map((a) => {
                      const Icon = a.icon;
                      return (
                        <button
                          key={a.title}
                          type="button"
                          onClick={() => onNavigateToTab?.('comunidade')}
                          className="w-full text-left py-2.5 flex items-center justify-between gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 px-1 -mx-1 rounded-lg transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div className={`w-9 h-9 rounded-xl ${a.bg} flex items-center justify-center shrink-0`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-xs font-bold text-[#0F172A] dark:text-slate-50 group-hover:text-[#1455AC] dark:group-hover:text-blue-400 transition-colors leading-snug">
                                {a.title}
                              </h4>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate leading-tight">{a.desc}</p>
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Card VILA AI */}
                <div className="rounded-2xl bg-[#0B2C58] text-white p-5 shadow-sm flex flex-col gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-5 h-5 text-sky-300" />
                    <span className="text-sm font-black">VILA AI</span>
                    <span className="text-[10px] text-sky-200/80">A sua assistente inteligente</span>
                  </div>
                  <p className="text-xs text-sky-100/90 leading-relaxed">
                    Pergunte à VILA AI sobre impacto, resultados e oportunidades.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAiAssistant}
                    className="mt-1 w-full py-2.5 px-4 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
                  >
                    <span>Falar com a VILA AI</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </aside>
            </div>
          </>
        ) : null}
      </div>

      {/* MODAL: Lançar Iniciativa */}
      {launchOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#1455AC] dark:text-blue-400 flex items-center justify-center">
                  <Plus className="w-4 h-4 stroke-[3]" />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-slate-50">Lançar Nova Iniciativa</h3>
              </div>
              <button
                type="button"
                onClick={() => setLaunchOpen(false)}
                className="w-7 h-7 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLaunchSubmit} className="mt-4 flex flex-col gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Título da Iniciativa</label>
                <input
                  type="text"
                  required
                  value={formNome}
                  onChange={(e) => setFormNome(e.target.value)}
                  placeholder="Ex: Reflorestamento e Proteção de Nascentes"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tema de Impacto</label>
                <select
                  value={formTema}
                  onChange={(e) => setFormTema(e.target.value as CommunityTheme)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-slate-800 dark:text-slate-100"
                >
                  {THEMES.map((tema) => (
                    <option key={tema} value={tema}>
                      {THEME_META[tema].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">País / Território</label>
                <select
                  value={formPais}
                  onChange={(e) => setFormPais(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Global (sem território)</option>
                  {countries.map((c) => (
                    <option key={c.id} value={c.iso2 ?? c.slug}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Descrição</label>
                <textarea
                  rows={3}
                  value={formDescricao}
                  onChange={(e) => setFormDescricao(e.target.value)}
                  placeholder="Explica o objetivo e as ações do projeto."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Meta numérica (opcional)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={formObjetivo}
                  onChange={(e) => setFormObjetivo(e.target.value)}
                  placeholder="Ex: 50000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              {formError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">{formError}</p>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                O projeto fica pendente até um moderador ou gestor o aprovar.
              </p>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
                <button
                  type="button"
                  onClick={() => setLaunchOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>{saving ? 'A enviar…' : 'Enviar para moderação'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Detalhes do Projeto */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
            <div className="p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span
                    className="inline-block text-[10px] font-bold px-2 py-0.5 rounded text-white"
                    style={{ background: THEME_META[selectedProject.tema].color }}
                  >
                    {THEME_META[selectedProject.tema].label}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mt-1.5">
                    {selectedProject.nome}
                  </h3>
                  <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                    {selectedProject.territorio_nome ?? 'Global'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedProject.descricao ? (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {selectedProject.descricao}
                </p>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500">Sem descrição.</p>
              )}

              <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-100 dark:border-slate-700 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 dark:text-slate-500 block text-[10px]">Medições registadas</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                    {selectedProject.medicoes}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 dark:text-slate-500 block text-[10px]">Meta</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                    {selectedProject.objetivo !== null ? numero(selectedProject.objetivo) : '—'}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-1.5">
                  Medições de impacto
                </h4>
                {metricsLoading ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">A carregar medições…</p>
                ) : metricsError ? (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{metricsError}</p>
                ) : projectMetrics.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ainda não há medições para este projeto.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl">
                    {projectMetrics.map((m) => (
                      <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-700 dark:text-slate-200 block truncate">
                            {m.nome}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            {m.medicao_data}
                            {m.territorio_nome && ` · ${m.territorio_nome}`}
                          </span>
                        </div>
                        <span className="font-bold text-[#1455AC] dark:text-blue-400 whitespace-nowrap">
                          {numero(m.valor)}
                          {m.unidade ? ` ${m.unidade}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MainImpactGlobalView;
