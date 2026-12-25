import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Leaf,
  GraduationCap,
  Palette,
  Cpu,
  HeartPulse,
  Scale,
  Rocket,
  Plus,
  ArrowRight,
  Bookmark,
  Share2,
  Users,
  Sparkles,
  MapPin,
  X,
  Check,
  PenLine,
  CalendarDays,
  Layers,
  Activity,
} from 'lucide-react';
import {
  api,
  ApiError,
  type CommunityTheme,
  type EventItem,
  type ImpactOverview,
  type NewsArticle,
} from '../lib/api';
import { useTerritories } from '../lib/territories';

export interface GlobalNewsViewProps {
  onOpenAiAssistant?: () => void;
  onExploreMap?: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

interface ThemeMeta {
  label: string;
  color: string;
  softBg: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const THEME_META: Record<CommunityTheme, ThemeMeta> = {
  ambiente: {
    label: 'Ambiente',
    color: 'text-emerald-600',
    softBg: 'bg-emerald-50 dark:bg-emerald-500/10',
    icon: Leaf,
  },
  educacao: {
    label: 'Educação',
    color: 'text-blue-600',
    softBg: 'bg-blue-50 dark:bg-blue-500/10',
    icon: GraduationCap,
  },
  cultura: {
    label: 'Cultura',
    color: 'text-amber-600',
    softBg: 'bg-amber-50 dark:bg-amber-500/10',
    icon: Palette,
  },
  tecnologia: {
    label: 'Tecnologia',
    color: 'text-cyan-600',
    softBg: 'bg-cyan-50 dark:bg-cyan-500/10',
    icon: Cpu,
  },
  saude: {
    label: 'Saúde',
    color: 'text-rose-600',
    softBg: 'bg-rose-50 dark:bg-rose-500/10',
    icon: HeartPulse,
  },
  direitos_humanos: {
    label: 'Direitos Humanos',
    color: 'text-orange-600',
    softBg: 'bg-orange-50 dark:bg-orange-500/10',
    icon: Scale,
  },
  empreendedorismo: {
    label: 'Empreendedorismo',
    color: 'text-violet-600',
    softBg: 'bg-violet-50 dark:bg-violet-500/10',
    icon: Rocket,
  },
  outros: {
    label: 'Outros',
    color: 'text-slate-600',
    softBg: 'bg-slate-100 dark:bg-slate-700/40',
    icon: Globe,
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

const temaMeta = (tema: CommunityTheme | null): ThemeMeta =>
  THEME_META[tema ?? 'outros'] ?? THEME_META.outros;

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function formatarData(value: string | null): string {
  if (!value) return 'Por publicar';
  const [data] = value.split(' ');
  const [ano, mes, dia] = data.split('-').map(Number);
  if (!ano || !mes || !dia) return value;
  return `${dia} ${MESES[mes - 1] ?? ''} ${ano}`;
}

function formatarDataHora(value: string): string {
  const [data, hora] = value.split(' ');
  const base = formatarData(data);
  const h = hora ? hora.slice(0, 5) : '';
  return h && h !== '00:00' ? `${base} · ${h}` : base;
}

const numero = (value: number) => new Intl.NumberFormat('pt-PT').format(value);

export const GlobalNewsView: React.FC<GlobalNewsViewProps> = ({
  onOpenAiAssistant,
  onExploreMap,
  onOpenAuth,
}) => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [impact, setImpact] = useState<ImpactOverview | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [activeTheme, setActiveTheme] = useState<'todas' | CommunityTheme>('todas');
  const [savedNewsIds, setSavedNewsIds] = useState<string[]>([]);
  const [readingArticle, setReadingArticle] = useState<NewsArticle | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [composeOpen, setComposeOpen] = useState(false);
  const [formTitulo, setFormTitulo] = useState('');
  const [formResumo, setFormResumo] = useState('');
  const [formTema, setFormTema] = useState<CommunityTheme>('ambiente');
  const [formPais, setFormPais] = useState('');
  const [formCorpo, setFormCorpo] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const territories = useTerritories();
  const countries = useMemo(() => territories ?? [], [territories]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      api.news(),
      api.impact(),
      api.events({ futuro: true }),
    ])
      .then(([newsRes, impactRes, eventsRes]) => {
        if (!active) return;
        setArticles(newsRes.data);
        setImpact(impactRes.data);
        setEvents(eventsRes.data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Não foi possível carregar as notícias.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const filteredArticles = useMemo(() => {
    if (activeTheme === 'todas') return articles;
    return articles.filter((article) => (article.tema ?? 'outros') === activeTheme);
  }, [articles, activeTheme]);

  const heroArticle = filteredArticles[0] ?? null;
  const mainArticles = filteredArticles.slice(1, 9);
  const highlightArticles = filteredArticles.slice(0, 5);

  const tendencias = useMemo(() => {
    const counts = new Map<CommunityTheme, number>();
    for (const article of articles) {
      const tema = article.tema ?? 'outros';
      counts.set(tema, (counts.get(tema) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tema, total], index) => ({
        rank: index + 1,
        tema,
        label: THEME_META[tema].label,
        total,
      }));
  }, [articles]);

  const toggleSaveNews = (id: string) => {
    setSavedNewsIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast('Link copiado!');
    }
  };

  const abrirComposicao = () => {
    setFormError(null);
    setComposeOpen(true);
  };

  const fecharComposicao = () => {
    if (saving) return;
    setComposeOpen(false);
    setFormError(null);
  };

  const handleCreateArticle = async (estado: 'rascunho' | 'pendente') => {
    if (saving) return;
    const titulo = formTitulo.trim();
    if (titulo.length < 2) {
      setFormError('Escreve o título do artigo.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.createArticle({
        titulo,
        resumo: formResumo.trim() || undefined,
        corpo: formCorpo.trim() || undefined,
        tema: formTema,
        pais_slug: formPais || undefined,
        estado,
      });
      setComposeOpen(false);
      setFormTitulo('');
      setFormResumo('');
      setFormTema('ambiente');
      setFormPais('');
      setFormCorpo('');
      showToast(
        estado === 'rascunho'
          ? 'Rascunho guardado.'
          : 'Artigo enviado para moderação.'
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setComposeOpen(false);
        onOpenAuth?.('login');
      } else {
        setFormError(err instanceof Error ? err.message : 'Não foi possível guardar o artigo.');
      }
    } finally {
      setSaving(false);
    }
  };

  const impactStats = [
    {
      label: 'Projetos publicados',
      value: numero(impact?.resumo.projetos_publicados ?? 0),
      icon: Layers,
      tile: 'bg-blue-50 text-[#1455AC] border-blue-100/70 dark:bg-blue-500/10 dark:border-blue-500/20 dark:text-blue-400',
    },
    {
      label: 'Comunidades publicadas',
      value: numero(impact?.resumo.comunidades_publicadas ?? 0),
      icon: Users,
      tile: 'bg-emerald-50 text-emerald-600 border-emerald-100/70 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-400',
    },
    {
      label: 'Territórios com projetos',
      value: numero(impact?.resumo.territorios_com_projetos ?? 0),
      icon: Globe,
      tile: 'bg-purple-50 text-purple-600 border-purple-100/70 dark:bg-purple-500/10 dark:border-purple-500/20 dark:text-purple-400',
    },
    {
      label: 'Medições de impacto',
      value: numero(impact?.resumo.medicoes ?? 0),
      icon: Activity,
      tile: 'bg-orange-50 text-[#f58300] border-orange-100/70 dark:bg-orange-500/10 dark:border-orange-500/20',
    },
  ];

  return (
    <div id="mundo-em-movimento-view" className="w-full bg-[#F1F5F9] dark:bg-slate-950 min-h-full pb-14 font-sans">
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-5 lg:px-6 py-5 sm:py-6 flex flex-col gap-6">
        {/* Cabeçalho */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 font-sans">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl sm:text-[28px] font-extrabold text-slate-900 dark:text-slate-50 leading-tight tracking-tight font-sans">
              Mundo em Movimento
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-3xl leading-relaxed font-normal">
              As notícias e acontecimentos que têm impacto global. <br className="hidden sm:inline" />
              Essencial para entender o presente e construir o futuro.
            </p>
          </div>
          <button
            type="button"
            onClick={abrirComposicao}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold shadow-xs cursor-pointer self-start sm:self-auto shrink-0"
          >
            <PenLine className="w-4 h-4" />
            <span>Escrever artigo</span>
          </button>
        </header>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start w-full">
          {/* Coluna Esquerda */}
          <div className="xl:col-span-9 flex flex-col gap-6 w-full">
            {/* Pills de tema */}
            <nav
              id="category-filter-pills"
              className="relative z-20 flex flex-wrap items-center gap-1.5 pt-0.5 select-none"
              aria-label="Filtro de Categorias"
            >
              <button
                type="button"
                onClick={() => setActiveTheme('todas')}
                className={`inline-flex items-center gap-1.5 py-1.5 px-3 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  activeTheme === 'todas'
                    ? 'bg-[#1455AC] text-white border border-[#1455AC] shadow-xs'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Globe className={`w-3 h-3 ${activeTheme === 'todas' ? 'text-white' : 'text-slate-500'}`} strokeWidth={2.2} />
                <span>Todas</span>
              </button>
              {THEMES.map((tema) => {
                const meta = THEME_META[tema];
                const Icon = meta.icon;
                const isActive = activeTheme === tema;
                return (
                  <button
                    key={tema}
                    type="button"
                    onClick={() => setActiveTheme(tema)}
                    className={`inline-flex items-center gap-1.5 py-1.5 px-3 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#1455AC] text-white border border-[#1455AC] shadow-xs'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Icon className={`w-3 h-3 ${isActive ? 'text-white' : meta.color}`} strokeWidth={2.2} />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </nav>

            {error ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/50 p-8 text-center space-y-3">
                <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="px-4 py-2 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold cursor-pointer"
                >
                  Tentar novamente
                </button>
              </div>
            ) : loading ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
                A carregar notícias…
              </div>
            ) : (
              <>
                {/* Hero + Impacto em números */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch w-full">
                  <article
                    id="hero-news-card"
                    className="lg:col-span-8 relative overflow-hidden rounded-[18px] min-h-[290px] lg:min-h-[310px] flex flex-col p-4 sm:p-5 text-white shadow-md border border-slate-900/10 font-['Inter']"
                  >
                    <img
                      src="/mundo.png"
                      alt="Terra vista do espaço à noite com cidades iluminadas"
                      className="absolute inset-0 w-full h-full object-cover object-center"
                    />
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundImage:
                          'linear-gradient(90deg, rgba(2,8,23,0.92) 0%, rgba(2,8,23,0.72) 38%, rgba(2,8,23,0.25) 72%, rgba(2,8,23,0.05) 100%)',
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />

                    {heroArticle ? (
                      <div className="relative z-10 flex flex-col h-full">
                        <span
                          id="hero-badge-impacto"
                          className="self-start inline-flex items-center px-2.5 py-[5px] rounded-full text-[10px] font-bold uppercase tracking-wide bg-[#E11D48] text-white shadow-xs"
                        >
                          {temaMeta(heroArticle.tema).label}
                        </span>

                        <div className="mt-2 text-[11px] text-slate-200/90 tracking-wide font-medium flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-white/85 uppercase tracking-wide">
                            {heroArticle.territorio_nome ?? 'Global'}
                          </span>
                          <span className="opacity-70">{formatarData(heroArticle.publicado_em)}</span>
                          {heroArticle.autor_nome && (
                            <span className="opacity-70">· {heroArticle.autor_nome}</span>
                          )}
                        </div>

                        <h2 className="mt-3 max-w-[520px] text-xl lg:text-2xl font-bold text-white leading-[1.35] tracking-tight">
                          {heroArticle.titulo}
                        </h2>

                        {heroArticle.resumo && (
                          <p className="mt-5 sm:mt-6 max-w-[460px] text-[12px] sm:text-[13px] text-white leading-[1.6] font-normal">
                            {heroArticle.resumo}
                          </p>
                        )}

                        <div className="mt-6 sm:mt-7 flex items-center gap-2.5 pb-7">
                          <button
                            type="button"
                            id="btn-ler-noticia-completa"
                            onClick={() => setReadingArticle(heroArticle)}
                            className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-[11px] sm:text-xs font-semibold transition-all shadow-md hover:shadow-lg cursor-pointer group/btn"
                          >
                            <span>Ler notícia completa</span>
                            <ArrowRight className="w-4 h-4 transform group-hover/btn:translate-x-0.5 transition-transform stroke-[2.2]" />
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSaveNews(heroArticle.id)}
                            aria-label="Salvar notícia"
                            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-all cursor-pointer border ${
                              savedNewsIds.includes(heroArticle.id)
                                ? 'bg-[#1455AC] text-white border-[#1455AC]'
                                : 'bg-black/35 hover:bg-black/55 text-white/90 hover:text-white border-white/20'
                            }`}
                          >
                            <Bookmark
                              className={`w-4 h-4 ${savedNewsIds.includes(heroArticle.id) ? 'fill-current' : ''}`}
                              strokeWidth={2}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={handleShare}
                            aria-label="Compartilhar notícia"
                            className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 text-white/90 hover:text-white border border-white/20 flex items-center justify-center backdrop-blur-md transition-all cursor-pointer"
                          >
                            <Share2 className="w-4 h-4" strokeWidth={2} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="relative z-10 flex flex-col justify-center h-full gap-2">
                        <span className="self-start inline-flex items-center px-2.5 py-[5px] rounded-full text-[10px] font-bold uppercase tracking-wide bg-[#E11D48] text-white">
                          MUNDO EM MOVIMENTO
                        </span>
                        <h2 className="text-xl lg:text-2xl font-bold text-white leading-tight">
                          Ainda não há artigos publicados.
                        </h2>
                        <p className="text-xs text-slate-200 max-w-md">
                          Escreve o primeiro artigo ou escolhe outro tema. Os artigos aprovados
                          aparecem aqui.
                        </p>
                      </div>
                    )}
                  </article>

                  {/* Impacto em números (dados reais da API) */}
                  <aside
                    id="impacto-em-numeros-card"
                    className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs p-4 sm:p-5 flex flex-col justify-between font-sans"
                  >
                    <div className="flex items-center justify-between gap-2 mb-3 font-sans">
                      <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-50 font-sans tracking-tight">
                        Impacto em números
                      </h3>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 flex-1 content-center font-sans">
                      {impactStats.map((stat) => {
                        const Icon = stat.icon;
                        return (
                          <div
                            key={stat.label}
                            className="bg-slate-50/70 dark:bg-slate-800/60 rounded-xl p-3 sm:p-3.5 flex flex-col justify-between border border-slate-100 dark:border-slate-800"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 ${stat.tile}`}>
                                <Icon className="w-4.5 h-4.5" strokeWidth={2} />
                              </div>
                              <div className="text-xl sm:text-[22px] font-bold text-slate-900 dark:text-slate-50 font-sans tracking-tight">
                                {stat.value}
                              </div>
                            </div>
                            <div className="mt-2.5 text-[11.5px] sm:text-xs font-normal text-slate-500 dark:text-slate-400 leading-snug">
                              {stat.label}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </aside>
                </div>

                {/* Principais notícias */}
                <section id="principais-noticias-section" className="flex flex-col gap-3.5 font-sans">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl sm:text-[22px] font-bold text-slate-900 dark:text-slate-50 font-sans tracking-tight">
                      Principais notícias
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {filteredArticles.length} {filteredArticles.length === 1 ? 'artigo' : 'artigos'}
                    </span>
                  </div>

                  {mainArticles.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      {heroArticle
                        ? 'Há apenas o artigo em destaque para este tema.'
                        : 'Sem artigos para este tema.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      {mainArticles.map((item) => {
                        const meta = temaMeta(item.tema);
                        const isSaved = savedNewsIds.includes(item.id);
                        return (
                          <article
                            key={item.id}
                            onClick={() => setReadingArticle(item)}
                            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-3 shadow-2xs hover:shadow-sm transition-all duration-200 flex flex-col justify-between group cursor-pointer"
                          >
                            <div>
                              <div className="mb-2">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider ${meta.softBg} ${meta.color} border border-current/15 whitespace-nowrap`}
                                >
                                  {meta.label}
                                </span>
                              </div>

                              <div className="relative w-full h-[88px] sm:h-[92px] overflow-hidden rounded-lg bg-gradient-to-br from-[#1455AC] via-[#1E63B8] to-[#0F448A] flex items-end p-3">
                                <span className="text-white/90 text-[10px] font-semibold uppercase tracking-wide line-clamp-2">
                                  {item.territorio_nome ?? 'Global'}
                                </span>
                              </div>

                              <div className="mt-2 flex flex-col gap-0.5">
                                <span className="text-[10.5px] font-medium text-slate-400 dark:text-slate-500">
                                  {formatarData(item.publicado_em)}
                                </span>
                                <h4 className="text-xs sm:text-[12.5px] font-bold text-slate-900 dark:text-slate-50 leading-snug font-sans line-clamp-2 group-hover:text-[#1455AC] transition-colors">
                                  {item.titulo}
                                </h4>
                              </div>
                            </div>

                            <div className="mt-2.5 pt-1.5 border-t border-slate-100/80 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 font-sans">
                              <span className="inline-flex items-center gap-1 font-normal truncate text-slate-500 dark:text-slate-400 max-w-[130px]">
                                <Globe className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" strokeWidth={1.8} />
                                <span className="truncate">{item.territorio_nome ?? 'Global'}</span>
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0 text-slate-400 dark:text-slate-500">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSaveNews(item.id);
                                  }}
                                  className="p-1 rounded text-slate-400 dark:text-slate-500 hover:text-[#1455AC] transition-colors cursor-pointer"
                                  aria-label="Salvar"
                                >
                                  <Bookmark
                                    className={`w-3.5 h-3.5 ${isSaved ? 'text-[#1455AC] fill-current' : ''}`}
                                    strokeWidth={1.8}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleShare();
                                  }}
                                  className="p-1 rounded text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors cursor-pointer"
                                  aria-label="Compartilhar"
                                >
                                  <Share2 className="w-3.5 h-3.5" strokeWidth={1.8} />
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>

          {/* Coluna Direita */}
          <div className="xl:col-span-3 flex flex-col gap-6 w-full">
            <div
              id="em-destaque-agora-card"
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-2xs flex flex-col gap-4 font-sans"
            >
              <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-sans tracking-tight">
                  Em destaque agora
                </h3>
              </div>

              {highlightArticles.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sem artigos publicados.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                  {highlightArticles.map((item) => {
                    const meta = temaMeta(item.tema);
                    const isSaved = savedNewsIds.includes(item.id);
                    return (
                      <article
                        key={item.id}
                        onClick={() => setReadingArticle(item)}
                        className="py-3.5 first:pt-0 last:pb-0 flex items-center gap-3 group font-sans cursor-pointer"
                      >
                        <div className="w-[68px] h-[68px] rounded-lg overflow-hidden shrink-0 bg-gradient-to-br from-[#1455AC] to-[#0F448A] flex items-end p-1.5">
                          <span className="text-white/90 text-[9px] font-bold leading-tight line-clamp-2">
                            {item.territorio_nome ?? 'Global'}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col justify-between h-[68px] py-0.5">
                          <span className={`text-[9.5px] font-extrabold uppercase tracking-wider ${meta.color}`}>
                            {meta.label}
                          </span>
                          <h4 className="text-[12px] font-bold text-slate-900 dark:text-slate-50 leading-snug line-clamp-2 group-hover:text-[#1455AC] transition-colors font-sans">
                            {item.titulo}
                          </h4>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                            <span>{formatarData(item.publicado_em)}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSaveNews(item.id);
                              }}
                              className="text-slate-400 dark:text-slate-500 hover:text-[#1455AC] transition-colors cursor-pointer"
                              aria-label="Salvar"
                            >
                              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'text-[#1455AC] fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              id="tendencias-globais-card"
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3.5 sm:px-4.5 shadow-2xs flex flex-col gap-2.5 font-sans"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-[15px] sm:text-base font-bold text-slate-900 dark:text-slate-50 font-sans tracking-tight">
                  Temas em destaque
                </h3>
              </div>

              {tendencias.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Sem dados ainda.</p>
              ) : (
                <div className="flex flex-col gap-1">
                  {tendencias.map((trend) => (
                    <button
                      key={trend.rank}
                      type="button"
                      onClick={() => setActiveTheme(trend.tema)}
                      className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer w-full text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-5.5 h-5.5 rounded-full bg-[#1455AC]/10 dark:bg-[#1455AC]/20 text-[#1455AC] flex items-center justify-center text-[11px] font-bold font-sans shrink-0">
                          {trend.rank}
                        </div>
                        <span className="text-xs sm:text-[12.5px] font-bold text-slate-900 dark:text-slate-50 tracking-tight font-sans">
                          {trend.label}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                        {trend.total} {trend.total === 1 ? 'artigo' : 'artigos'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Próximos eventos (dados do banco) */}
        <section
          id="acompanhe-o-mundo-ao-vivo-section"
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 sm:p-6 shadow-2xs flex flex-col gap-4 mt-2 font-sans"
        >
          <div className="flex flex-col gap-0.5">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 font-sans tracking-tight">
              Próximos eventos globais
            </h3>
            <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 font-sans">
              Encontros publicados na plataforma, com inscrição aberta.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch font-sans">
            {events.length === 0 ? (
              <div className="md:col-span-2 lg:col-span-3 bg-slate-50/90 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                Ainda não há eventos futuros publicados.
              </div>
            ) : (
              events.slice(0, 4).map((ev, index) => (
                <div
                  key={ev.id}
                  className="bg-slate-50/90 dark:bg-slate-800/60 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                        index % 2 === 0
                          ? 'bg-[#1455AC] text-white'
                          : 'bg-slate-800 text-white dark:bg-slate-700'
                      }`}
                    >
                      {ev.modalidade}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  </div>
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-300 shadow-2xs">
                      <CalendarDays className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-slate-50 leading-tight line-clamp-2 font-sans">
                        {ev.titulo}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate flex items-center gap-1 font-sans">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>{ev.local ?? 'Online'}</span>
                      </p>
                      <p className="text-[10.5px] text-slate-400 dark:text-slate-500 mt-0.5 font-sans">
                        {formatarDataHora(ev.comeca_em)} · {ev.inscritos}{' '}
                        {ev.inscritos === 1 ? 'inscrito' : 'inscritos'}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}

            <div
              onClick={onExploreMap}
              className="bg-[#1455AC]/5 dark:bg-[#1455AC]/15 hover:bg-[#1455AC]/10 dark:hover:bg-[#1455AC]/25 rounded-xl p-3.5 border border-[#1455AC]/20 flex items-center justify-center gap-3 transition-colors cursor-pointer group text-center"
            >
              <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-[#1455AC]/30 text-[#1455AC] flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                <Globe className="w-5 h-5" />
              </div>
              <span className="text-xs sm:text-[13px] font-bold text-[#1455AC] group-hover:underline text-left leading-snug font-sans">
                Ver mapa de crises <br /> e acontecimentos
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Modal: ler artigo */}
      {readingArticle && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 font-sans"
          onClick={() => setReadingArticle(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-gradient-to-br from-[#1455AC] via-[#1E63B8] to-[#0F448A] p-5 sm:p-6 text-white shrink-0">
              <button
                type="button"
                onClick={() => setReadingArticle(null)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-white/15 border border-white/25">
                {temaMeta(readingArticle.tema).label}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold mt-2 leading-snug pr-8">
                {readingArticle.titulo}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-white/85">
                <span>{formatarData(readingArticle.publicado_em)}</span>
                <span>·</span>
                <span>{readingArticle.territorio_nome ?? 'Global'}</span>
                {readingArticle.autor_nome && (
                  <>
                    <span>·</span>
                    <span>{readingArticle.autor_nome}</span>
                  </>
                )}
              </div>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
              {readingArticle.resumo && (
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                  {readingArticle.resumo}
                </p>
              )}
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                {readingArticle.corpo ?? 'Este artigo ainda não tem corpo escrito.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modal: escrever artigo */}
      {composeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 font-sans"
          onClick={fecharComposicao}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  Escrever artigo
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  O artigo fica pendente até um moderador o publicar.
                </p>
              </div>
              <button
                type="button"
                onClick={fecharComposicao}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreateArticle('pendente');
              }}
              className="p-5 space-y-3 overflow-y-auto flex-1"
            >
              {formError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-900/40 rounded-xl px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  value={formTitulo}
                  onChange={(e) => setFormTitulo(e.target.value)}
                  placeholder="Ex: Comunidades costeiras unem-se para limpar o litoral"
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tema
                  </label>
                  <select
                    value={formTema}
                    onChange={(e) => setFormTema(e.target.value as CommunityTheme)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                  >
                    {THEMES.map((tema) => (
                      <option key={tema} value={tema}>
                        {THEME_META[tema].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Território
                  </label>
                  <select
                    value={formPais}
                    onChange={(e) => setFormPais(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                  >
                    <option value="">Global</option>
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
                  Resumo
                </label>
                <textarea
                  rows={2}
                  value={formResumo}
                  onChange={(e) => setFormResumo(e.target.value)}
                  placeholder="Uma ou duas frases que resumem a notícia."
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Corpo do artigo
                </label>
                <textarea
                  rows={5}
                  value={formCorpo}
                  onChange={(e) => setFormCorpo(e.target.value)}
                  placeholder="Escreve aqui a notícia completa."
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC] text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={fecharComposicao}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleCreateArticle('rascunho')}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer disabled:opacity-50"
                >
                  Guardar rascunho
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {saving ? 'A enviar…' : 'Enviar para publicação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2 rounded-full text-xs font-medium shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 font-sans">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Botão Flutuante VILA AI */}
      <button
        type="button"
        onClick={onOpenAiAssistant}
        id="floating-vila-ai-btn"
        className="fixed bottom-6 right-6 z-40 w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#1455AC] hover:bg-[#0F448A] text-white shadow-xl hover:shadow-2xl hover:scale-105 transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer border-2 border-white/20 group font-sans"
        aria-label="Assistente VILA AI"
      >
        <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform text-[#f58300]" />
        <span className="text-[9px] font-extrabold tracking-wider">VILA AI</span>
      </button>
    </div>
  );
};

export default GlobalNewsView;
