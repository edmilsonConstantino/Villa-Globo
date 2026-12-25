import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight, MapPin } from 'lucide-react';
import { api, type EventItem } from '../lib/api';

interface GlobalCalendarWidgetProps {
  onSelectDay?: (day: number, iso?: string) => void;
  onViewFullCalendar?: () => void;
  className?: string;
  events?: EventItem[];
}

const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const isoDay = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** Mapa AAAA-MM-DD -> eventos que decorrem nesse dia (início até fim). */
function agruparPorDia(events: EventItem[]): Map<string, EventItem[]> {
  const map = new Map<string, EventItem[]>();
  for (const ev of events) {
    const start = ev.comeca_em.slice(0, 10);
    const end = (ev.termina_em ?? ev.comeca_em).slice(0, 10);
    const startDate = new Date(`${start}T00:00:00Z`);
    const endDate = new Date(`${end}T00:00:00Z`);
    if (Number.isNaN(startDate.getTime())) continue;
    const limite = new Date(startDate.getTime() + 60 * 24 * 60 * 60 * 1000);
    const fim = Number.isNaN(endDate.getTime()) || endDate < startDate ? startDate : endDate;
    for (let d = new Date(startDate); d <= fim && d <= limite; d.setUTCDate(d.getUTCDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
  }
  return map;
}

const horaDe = (value: string) => (value.length >= 16 ? value.slice(11, 16) : '');

export const GlobalCalendarWidget: React.FC<GlobalCalendarWidgetProps> = ({
  onSelectDay,
  onViewFullCalendar,
  className = '',
  events: eventsProp,
}) => {
  const hoje = new Date();
  const [year, setYear] = useState(hoje.getFullYear());
  const [month, setMonth] = useState(hoje.getMonth());
  const [selectedIso, setSelectedIso] = useState(isoDay(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()));

  const [remoteEvents, setRemoteEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(!eventsProp);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (eventsProp) return;
    let active = true;
    setLoading(true);
    setError(null);
    api
      .events()
      .then((res) => {
        if (active) setRemoteEvents(res.data);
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
  }, [eventsProp]);

  const events = eventsProp ?? remoteEvents;
  const porDia = useMemo(() => agruparPorDia(events), [events]);

  // 42 células (6 semanas) com Segunda-feira como primeiro dia.
  const cells = useMemo(() => {
    const primeiro = new Date(year, month, 1);
    const offset = (primeiro.getDay() + 6) % 7;
    const inicio = new Date(year, month, 1 - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
      return {
        day: d.getDate(),
        isCurrentMonth: d.getMonth() === month && d.getFullYear() === year,
        iso: isoDay(d.getFullYear(), d.getMonth(), d.getDate()),
      };
    });
  }, [year, month]);

  const selectedEvents = porDia.get(selectedIso) ?? [];

  const mudarMes = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const irParaHoje = () => {
    const h = new Date();
    setYear(h.getFullYear());
    setMonth(h.getMonth());
    setSelectedIso(isoDay(h.getFullYear(), h.getMonth(), h.getDate()));
  };

  const handleDayClick = (cell: { day: number; isCurrentMonth: boolean; iso: string }) => {
    if (!cell.isCurrentMonth) return;
    setSelectedIso(cell.iso);
    onSelectDay?.(cell.day, cell.iso);
  };

  return (
    <div
      id="global-calendar-widget"
      className={`rounded-[18px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-5 min-h-[360px] sm:min-h-[380px] lg:min-h-[410px] flex flex-col justify-between shadow-xs ${className}`}
    >
      <div>
        {/* Cabeçalho do Card */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-50 font-sans tracking-tight">
            Calendário Global
          </h3>
          <button
            type="button"
            onClick={irParaHoje}
            className="text-[11px] font-semibold text-[#1455AC] hover:underline cursor-pointer"
          >
            Hoje
          </button>
        </div>

        {/* Navegação de Mês */}
        <div className="flex items-center justify-between py-2.5 px-1">
          <button
            type="button"
            onClick={() => mudarMes(-1)}
            aria-label="Mês anterior"
            className="p-1 rounded-md text-[#1455AC] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 stroke-[2.2]" />
          </button>
          <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-slate-50 font-sans select-none">
            {MESES[month]} {year}
          </span>
          <button
            type="button"
            onClick={() => mudarMes(1)}
            aria-label="Próximo mês"
            className="p-1 rounded-md text-[#1455AC] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>

        {/* Dias da Semana: SEG TER QUA QUI SEX SÁB DOM */}
        <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-bold text-slate-400 dark:text-slate-500 mb-1.5 select-none font-sans">
          <span>SEG</span>
          <span>TER</span>
          <span>QUA</span>
          <span>QUI</span>
          <span>SEX</span>
          <span>SÁB</span>
          <span>DOM</span>
        </div>

        {/* Grade de Dias */}
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-sans">
          {cells.map((cell) => {
            const isSelected = cell.isCurrentMonth && cell.iso === selectedIso;
            const hasEvent = cell.isCurrentMonth && (porDia.get(cell.iso)?.length ?? 0) > 0;

            return (
              <div key={cell.iso} className="flex items-center justify-center p-0.5">
                <button
                  type="button"
                  onClick={() => handleDayClick(cell)}
                  disabled={!cell.isCurrentMonth}
                  aria-label={`${cell.day}${hasEvent ? ', com eventos' : ''}`}
                  className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-full flex flex-col items-center justify-center transition-all select-none ${
                    !cell.isCurrentMonth
                      ? 'text-slate-300 dark:text-slate-700 cursor-default font-normal'
                      : isSelected
                      ? 'bg-[#1455AC] text-white font-bold shadow-xs cursor-pointer'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer'
                  }`}
                >
                  <span className="text-[11.5px] sm:text-xs leading-none">{cell.day}</span>
                  {hasEvent && !isSelected && (
                    <span className="w-1 h-1 rounded-full bg-[#f58300] mt-0.5" />
                  )}
                  {hasEvent && isSelected && (
                    <span className="w-1 h-1 rounded-full bg-white mt-0.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Eventos do dia selecionado */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 min-h-[54px]">
          {loading ? (
            <p className="text-[11px] text-slate-400 dark:text-slate-500">A carregar eventos…</p>
          ) : error ? (
            <p className="text-[11px] text-rose-500">{error}</p>
          ) : selectedEvents.length === 0 ? (
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Sem eventos neste dia.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {selectedEvents.slice(0, 3).map((ev) => (
                <li key={ev.id} className="flex items-start gap-1.5 text-[11px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1455AC] mt-1.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {ev.titulo}
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1 truncate">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      {horaDe(ev.comeca_em)} · {ev.local ?? (ev.online_url ? 'Online' : 'Local a confirmar')}
                    </p>
                  </div>
                </li>
              ))}
              {selectedEvents.length > 3 && (
                <li className="text-[10px] text-slate-400 dark:text-slate-500">
                  +{selectedEvents.length - 3} eventos
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* Rodapé: Link "Ver calendário completo →" */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-center mt-3">
        <button
          type="button"
          onClick={onViewFullCalendar}
          className="inline-flex items-center gap-1.5 text-xs sm:text-[12.5px] font-bold text-[#1455AC] hover:underline transition-colors cursor-pointer group"
        >
          <span>Ver eventos</span>
          <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition-transform stroke-[2.2]" />
        </button>
      </div>
    </div>
  );
};
