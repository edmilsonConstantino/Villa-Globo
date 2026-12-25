import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  MapPin,
  Sparkles,
  Users,
  Calendar as CalendarIcon,
  Ticket,
  Globe,
  Wifi,
  X,
  Share2,
  Check,
  ChevronDown,
} from 'lucide-react';
import { GlobalWorldMapHero } from './GlobalWorldMapHero';
import { GlobalCalendarWidget } from './GlobalCalendarWidget';
import { api, ApiError, type EventItem } from '../lib/api';

interface GlobalEventsViewProps {
  onOpenAiAssistant?: () => void;
  onExploreMap?: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

const MODALITY_FILTERS = [
  { id: 'todas', label: 'Todas', icon: Globe, iconColor: 'text-[#1455AC]' },
  { id: 'presencial', label: 'Presencial', icon: MapPin, iconColor: 'text-emerald-600' },
  { id: 'online', label: 'Online', icon: Wifi, iconColor: 'text-blue-600' },
];

const REGIONS = [
  {
    id: 'america-do-norte',
    name: 'América do Norte',
    imageUrl: 'https://images.unsplash.com/photo-1605130284535-11dd9eedc58a?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'america-do-sul',
    name: 'América do Sul',
    imageUrl: 'https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'europa',
    name: 'Europa',
    imageUrl: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'africa',
    name: 'África',
    imageUrl: 'https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'asia',
    name: 'Ásia',
    imageUrl: 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'oceania',
    name: 'Oceânia',
    imageUrl: 'https://images.unsplash.com/photo-1624138784614-87fd1b6528f8?w=600&auto=format&fit=crop&q=80',
  },
];

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function normalizarRegiao(regiao: string | null): string | null {
  if (!regiao) return null;
  const r = regiao
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (r.includes('europa')) return 'europa';
  if (r.includes('africa')) return 'africa';
  if (r.includes('america do sul')) return 'america-do-sul';
  if (r.includes('america do norte') || r.includes('caribe') || r.includes('central')) {
    return 'america-do-norte';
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

function intervaloEvento(ev: EventItem): string {
  const inicio = formatarData(ev.comeca_em);
  if (!ev.termina_em) return inicio;
  const fimData = ev.termina_em.slice(0, 10);
  const iniData = ev.comeca_em.slice(0, 10);
  if (fimData === iniData) return inicio;
  const [ano, mes, dia] = fimData.split('-').map(Number);
  return `${inicio} – ${dia} ${MESES[mes - 1] ?? ''} ${ano}`;
}

const modalityBadge: Record<EventItem['modalidade'], string> = {
  online: 'bg-white/95 text-blue-700 border border-blue-500/80',
  presencial: 'bg-white/95 text-emerald-700 border border-emerald-500/80',
  hibrido: 'bg-white/95 text-amber-700 border border-amber-500/80',
};

const modalityLabel: Record<EventItem['modalidade'], string> = {
  online: 'ONLINE',
  presencial: 'PRESENCIAL',
  hibrido: 'HÍBRIDO',
};

export const GlobalEventsView: React.FC<GlobalEventsViewProps> = ({
  onOpenAiAssistant,
  onExploreMap,
  onOpenAuth,
}) => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [activeFilter, setActiveFilter] = useState('todas');
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [signupBusy, setSignupBusy] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .events()
      .then((res) => {
        if (active) setEvents(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Não foi possível ler os eventos.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const selectedEvent = useMemo(
    () => events.find((ev) => ev.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesModality =
        activeFilter === 'todas' ||
        event.modalidade === activeFilter ||
        (activeFilter === 'presencial' && event.modalidade === 'hibrido');
      const matchesRegion =
        !selectedRegion || normalizarRegiao(event.territorio_regiao) === selectedRegion;
      return matchesModality && matchesRegion;
    });
  }, [events, activeFilter, selectedRegion]);

  const regiaoCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of events) {
      const r = normalizarRegiao(ev.territorio_regiao);
      if (r) counts.set(r, (counts.get(r) ?? 0) + 1);
    }
    return counts;
  }, [events]);

  const showToast = useCallback((msg: string) => {
    setShareToast(msg);
    setTimeout(() => setShareToast((curr) => (curr === msg ? null : curr)), 2800);
  }, []);

  const toggleBookmark = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBookmarkedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleShare = (title: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${title} - Confira na plataforma VILA!`);
    }
    showToast('Link copiado para a área de transferência!');
  };

  const abrirEvento = (evento: EventItem) => {
    setSignupError(null);
    setSelectedEventId(evento.id);
  };

  const substituirEvento = (atualizado: EventItem) => {
    setEvents((prev) => prev.map((ev) => (ev.id === atualizado.id ? atualizado : ev)));
  };

  const handleSignup = async () => {
    if (!selectedEvent || signupBusy) return;
    setSignupBusy(true);
    setSignupError(null);
    try {
      const res = await api.signupEvent(selectedEvent.id);
      substituirEvento(res.data);
      showToast('Inscrição confirmada.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSelectedEventId(null);
        setIsCalendarOpen(false);
        onOpenAuth?.('login');
      } else {
        setSignupError(err instanceof Error ? err.message : 'Não foi possível concluir a inscrição.');
      }
    } finally {
      setSignupBusy(false);
    }
  };

  const handleCancelSignup = async () => {
    if (!selectedEvent || signupBusy) return;
    setSignupBusy(true);
    setSignupError(null);
    try {
      const res = await api.cancelEventSignup(selectedEvent.id);
      substituirEvento(res.data);
      showToast('Inscrição cancelada.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSelectedEventId(null);
        onOpenAuth?.('login');
      } else {
        setSignupError(err instanceof Error ? err.message : 'Não foi possível cancelar a inscrição.');
      }
    } finally {
      setSignupBusy(false);
    }
  };

  const featured = events.slice(0, 4);
  const upcoming = events.slice(0, 3);

  return (
    <div className="w-full bg-[#F8FAFC] dark:bg-slate-950 min-h-screen">
      <div className="px-4 sm:px-6 lg:px-8 pt-6 pb-16 max-w-[1600px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start font-sans">
          {/* Coluna Principal da Esquerda */}
          <section className="lg:col-span-8 xl:col-span-9 space-y-6 min-w-0" aria-label="Conteúdo Principal de Eventos">
            <header className="pb-1 font-sans">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight font-sans">
                Eventos Globais
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed max-w-2xl font-sans">
                Descubra eventos que conectam pessoas, ideias e soluções.
                <br className="hidden sm:inline" />{' '}
                Participe presencialmente ou online de qualquer lugar do mundo.
              </p>
            </header>

            {/* Hero com mapa e Calendário Global do banco */}
            <div className="relative">
              <GlobalWorldMapHero
                onExploreMap={onExploreMap}
                title="O mundo está acontecendo agora."
                subtitle="Explore eventos em todo o planeta em tempo real."
              />

              <div className="absolute top-5 right-5 sm:top-6 sm:right-6 z-20">
                <button
                  type="button"
                  onClick={() => setIsCalendarOpen((prev) => !prev)}
                  aria-expanded={isCalendarOpen}
                  aria-haspopup="true"
                  className={`inline-flex items-center gap-2 pl-3 pr-2.5 py-2 rounded-full text-xs sm:text-[13px] font-semibold backdrop-blur-md border transition-all cursor-pointer ${
                    isCalendarOpen
                      ? 'bg-white text-[#1455AC] border-white shadow-md'
                      : 'bg-black/40 text-white border-white/15 hover:bg-black/55'
                  }`}
                >
                  <CalendarIcon className="w-3.5 h-3.5" />
                  <span>Calendário</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${isCalendarOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isCalendarOpen && (
                  <div className="absolute right-0 mt-2 w-[300px] sm:w-[340px] z-30 animate-in fade-in slide-in-from-top-2 duration-150">
                    <GlobalCalendarWidget
                      className="shadow-2xl"
                      events={events}
                      onSelectDay={() => undefined}
                      onViewFullCalendar={() => setIsCalendarOpen(false)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Filtros de modalidade */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar select-none scroll-smooth">
              {MODALITY_FILTERS.map((pill) => {
                const Icon = pill.icon;
                const isActive = activeFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setActiveFilter(pill.id)}
                    className={`inline-flex items-center gap-2 py-2 px-4 rounded-full text-xs sm:text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer shrink-0 font-sans ${
                      isActive
                        ? 'bg-[#1455AC] text-white shadow-xs border border-[#1455AC]'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-2xs'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : pill.iconColor}`} />
                    <span>{pill.label}</span>
                  </button>
                );
              })}
              {(activeFilter !== 'todas' || selectedRegion) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveFilter('todas');
                    setSelectedRegion(null);
                  }}
                  className="text-xs font-semibold text-[#1455AC] hover:underline px-2 cursor-pointer"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            {/* Eventos */}
            <div className="space-y-3 pt-1 font-sans">
              <div className="flex items-center justify-between">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 font-sans">
                  Eventos recomendados para si
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {events.length} {events.length === 1 ? 'evento publicado' : 'eventos publicados'}
                </span>
              </div>

              {loading ? (
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
                  A carregar eventos…
                </div>
              ) : error ? (
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-rose-200 dark:border-rose-900/50 p-6 text-center space-y-3">
                  <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
                  <button
                    type="button"
                    onClick={() => setReloadKey((k) => k + 1)}
                    className="px-4 py-2 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold cursor-pointer"
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : filteredEvents.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-8 text-center space-y-1">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Ainda não há eventos para mostrar.
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {events.length > 0
                      ? 'Experimente limpar os filtros.'
                      : 'Os novos eventos publicados aparecem aqui e no calendário.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredEvents.map((event) => {
                    const isBookmarked = bookmarkedIds.includes(event.id);
                    return (
                      <article
                        key={event.id}
                        onClick={() => abrirEvento(event)}
                        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs hover:shadow-sm hover:border-slate-300 dark:hover:border-slate-600 transition-all duration-200 flex flex-col justify-between overflow-hidden group cursor-pointer"
                      >
                        <div className="relative h-28 w-full bg-gradient-to-br from-[#1455AC] via-[#1E63B8] to-[#0F448A] p-3.5 flex flex-col justify-between">
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wider uppercase shadow-xs bg-white/15 text-white border border-white/20">
                              {event.territorio_iso2 ? `${event.territorio_bandeira ?? ''} ${event.territorio_nome ?? ''}` : 'GLOBAL'}
                            </span>
                          </div>
                          <div className="text-white">
                            <p className="text-[11px] font-semibold text-white/80 uppercase tracking-wide">
                              {event.territorio_nome ?? 'Evento global'}
                            </p>
                            <p className="text-lg font-black leading-tight line-clamp-1">
                              {event.titulo}
                            </p>
                          </div>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between space-y-3 font-sans">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {intervaloEvento(event)}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[9px] font-extrabold tracking-wider uppercase shrink-0 ${modalityBadge[event.modalidade]}`}
                              >
                                {modalityLabel[event.modalidade]}
                              </span>
                            </div>
                            <h4
                              className="text-sm font-bold text-slate-900 dark:text-slate-50 leading-snug line-clamp-2 group-hover:text-[#1455AC] transition-colors"
                              title={event.titulo}
                            >
                              {event.titulo}
                            </h4>
                            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                              <MapPin className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                              <span className="truncate">
                                {event.local ?? (event.online_url ? 'Online' : 'Local a confirmar')}
                              </span>
                            </div>
                            {event.descricao && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1 line-clamp-2">
                                {event.descricao}
                              </p>
                            )}
                          </div>

                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between font-sans">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              <Users className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {event.inscritos} {event.inscritos === 1 ? 'inscrito' : 'inscritos'}
                                {event.lotacao !== null ? ` / ${event.lotacao}` : ''}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => toggleBookmark(event.id, e)}
                              title={isBookmarked ? 'Remover dos guardados' : 'Guardar evento'}
                              className="p-1 rounded-md text-slate-400 dark:text-slate-500 hover:text-[#1455AC] transition-colors cursor-pointer"
                            >
                              <Bookmark
                                className={`w-4 h-4 transition-transform active:scale-90 ${
                                  isBookmarked ? 'fill-[#1455AC] text-[#1455AC]' : 'hover:text-[#1455AC]'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Explore por região */}
            <div className="space-y-3 pt-2 font-sans">
              <div className="flex items-center justify-between">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 font-sans">
                  Explore por região
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRegion(null);
                    setActiveFilter('todas');
                  }}
                  className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#1455AC] hover:underline transition-colors cursor-pointer font-sans"
                >
                  <span>Ver todas as regiões</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 font-sans">
                {REGIONS.map((region) => {
                  const isSelected = selectedRegion === region.id;
                  const count = regiaoCounts.get(region.id) ?? 0;
                  return (
                    <div
                      key={region.id}
                      onClick={() => setSelectedRegion((prev) => (prev === region.id ? null : region.id))}
                      className={`relative h-28 sm:h-32 rounded-xl overflow-hidden group cursor-pointer border shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200 select-none ${
                        isSelected
                          ? 'ring-2 ring-[#1455AC] border-transparent shadow-md'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <img
                        src={region.imageUrl}
                        alt={region.name}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-106 transition-transform duration-300"
                        referrerPolicy="no-referrer"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10" />
                      <div className="absolute top-2.5 left-2.5 z-10 w-5 h-5 rounded-full bg-black/40 backdrop-blur-xs flex items-center justify-center text-white/90 border border-white/20">
                        <MapPin className="w-3 h-3 stroke-[2.2]" />
                      </div>
                      <div className="absolute bottom-2.5 left-3 right-3 z-10 font-sans">
                        <h4 className="text-xs sm:text-[13px] font-bold text-white leading-tight font-sans truncate">
                          {region.name}
                        </h4>
                        <p className="text-[10px] sm:text-[11px] font-medium text-white/80 mt-0.5 font-sans">
                          {count} {count === 1 ? 'evento' : 'eventos'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Barra Lateral Direita */}
          <aside className="lg:col-span-4 xl:col-span-3 space-y-6 min-w-0 lg:pt-[42px] font-sans" aria-label="Barra Lateral de Eventos">
            <div
              id="featured-events-card"
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-2xs space-y-3.5 font-sans"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 font-sans">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 font-sans">
                  Eventos em destaque
                </h3>
              </div>

              {featured.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Sem eventos publicados.</p>
              ) : (
                <div className="space-y-2.5 font-sans">
                  {featured.map((item) => (
                    <article
                      key={item.id}
                      onClick={() => abrirEvento(item)}
                      className="flex items-center gap-3 p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer group font-sans"
                    >
                      <div className="w-12 h-12 rounded-xl bg-[#1455AC]/10 border border-blue-100 dark:border-blue-500/20 text-[#1455AC] flex items-center justify-center shrink-0">
                        <CalendarIcon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0 font-sans">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider uppercase bg-[#1455AC]/10 text-[#1455AC]">
                          {modalityLabel[item.modalidade]}
                        </span>
                        <h4
                          className="text-xs font-bold text-slate-900 dark:text-slate-50 leading-snug line-clamp-1 mt-0.5 group-hover:text-[#1455AC] transition-colors font-sans"
                          title={item.titulo}
                        >
                          {item.titulo}
                        </h4>
                        <p className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium truncate mt-0.5 font-sans">
                          {formatarData(item.comeca_em)} · {item.local ?? 'Online'}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div
              id="upcoming-events-card"
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-2xs space-y-3.5 font-sans"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 font-sans">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 font-sans">
                  Próximos a começar
                </h3>
              </div>

              {upcoming.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Sem eventos futuros.</p>
              ) : (
                <div className="space-y-2.5 font-sans">
                  {upcoming.map((item) => (
                    <article
                      key={item.id}
                      onClick={() => abrirEvento(item)}
                      className="flex items-start gap-3 p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer group font-sans"
                    >
                      <div className="w-11 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100/70 dark:border-blue-500/20 text-center shrink-0">
                        <span className="block text-sm font-black text-[#1455AC] dark:text-blue-400 leading-none">
                          {item.comeca_em.slice(8, 10)}
                        </span>
                        <span className="block text-[8.5px] font-bold text-[#1455AC] dark:text-blue-400 uppercase mt-0.5">
                          {MESES[Number(item.comeca_em.slice(5, 7)) - 1] ?? ''}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0 font-sans">
                        <h4
                          className="text-xs font-bold text-slate-900 dark:text-slate-50 leading-snug line-clamp-1 mt-0.5 group-hover:text-[#1455AC] transition-colors font-sans"
                          title={item.titulo}
                        >
                          {item.titulo}
                        </h4>
                        <div className="flex items-center gap-1 text-[10.5px] text-slate-400 dark:text-slate-500 font-medium truncate mt-0.5 font-sans">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{item.local ?? 'Online'}</span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Modal de Detalhes do Evento */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 font-sans"
          onClick={() => setSelectedEventId(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[90vh] font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-36 sm:h-44 w-full bg-gradient-to-br from-[#1455AC] via-[#1E63B8] to-[#0F448A] p-5 shrink-0 flex flex-col justify-end text-white">
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-colors cursor-pointer backdrop-blur-md"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase bg-white/15 border border-white/25">
                  {modalityLabel[selectedEvent.modalidade]}
                </span>
                {selectedEvent.territorio_nome && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/15 border border-white/25">
                    {selectedEvent.territorio_bandeira} {selectedEvent.territorio_nome}
                  </span>
                )}
              </div>
              <h3 className="text-xl font-bold leading-snug">{selectedEvent.titulo}</h3>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4 font-sans">
              <div>
                <span className="text-xs font-semibold text-[#1455AC] uppercase tracking-wide font-sans">
                  {intervaloEvento(selectedEvent)}
                </span>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-2 font-sans">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {selectedEvent.local ??
                      (selectedEvent.online_url ? 'Evento online' : 'Local a confirmar')}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {selectedEvent.inscritos} {selectedEvent.inscritos === 1 ? 'inscrito' : 'inscritos'}
                    {selectedEvent.lotacao !== null ? ` de ${selectedEvent.lotacao} vagas` : ''}
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-3 font-sans">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5 font-sans">
                  Sobre o Evento
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-sans whitespace-pre-line">
                  {selectedEvent.descricao ?? 'Sem descrição.'}
                </p>
                {selectedEvent.online_url && (
                  <a
                    href={selectedEvent.online_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block mt-2 text-xs font-semibold text-[#1455AC] hover:underline break-all"
                  >
                    {selectedEvent.online_url}
                  </a>
                )}
              </div>

              {signupError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-900/40 rounded-xl px-3 py-2">
                  {signupError}
                </p>
              )}

              <div className="pt-2 flex items-center gap-2 font-sans">
                {selectedEvent.sou_inscrito ? (
                  <>
                    <div className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-500 text-white flex items-center justify-center gap-2">
                      <Check className="w-4 h-4" />
                      <span>Inscrição Confirmada</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelSignup}
                      disabled={signupBusy}
                      className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleSignup}
                    disabled={signupBusy || selectedEvent.esgotado}
                    className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-xs font-sans ${
                      selectedEvent.esgotado
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-[#f58300] hover:bg-[#d97400] text-white cursor-pointer disabled:opacity-60'
                    }`}
                  >
                    <Ticket className="w-4 h-4" />
                    <span>
                      {selectedEvent.esgotado
                        ? 'Evento lotado'
                        : signupBusy
                        ? 'A inscrever…'
                        : 'Inscrever-se no Evento'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleShare(selectedEvent.titulo)}
                  title="Partilhar"
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-[#1455AC] transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={(e) => toggleBookmark(selectedEvent.id, e)}
                  title={bookmarkedIds.includes(selectedEvent.id) ? 'Guardado' : 'Guardar'}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-[#1455AC] transition-colors cursor-pointer"
                >
                  <Bookmark
                    className={`w-4 h-4 ${
                      bookmarkedIds.includes(selectedEvent.id) ? 'fill-[#1455AC] text-[#1455AC]' : ''
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {shareToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2 rounded-full text-xs font-medium shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 font-sans">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>{shareToast}</span>
        </div>
      )}

      {/* Botão Flutuante VILA AI */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          type="button"
          onClick={onOpenAiAssistant}
          id="fab-vila-ai-events"
          className="relative group flex items-center justify-center w-14 h-14 rounded-full bg-[#1455AC] hover:bg-[#11468F] text-white shadow-xl shadow-blue-900/30 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
          aria-label="Abrir Assistente VILA AI"
          title="Assistente VILA AI"
        >
          <div className="flex flex-col items-center justify-center">
            <Sparkles className="w-5 h-5 text-white animate-pulse" />
            <span className="text-[8px] font-black tracking-tight uppercase leading-none mt-1">VILA AI</span>
          </div>
        </button>
      </div>
    </div>
  );
};

export default GlobalEventsView;
