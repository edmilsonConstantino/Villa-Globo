import React, { useEffect, useRef } from 'react';
import { BreadcrumbItem } from '../Topbar';
import { DemoUser } from '../../data/demoUsers';

/** Tipos e peças comuns do Painel de Gestão. */

export interface AdminViewProps {
  currentUser: DemoUser;
  onNavigateToTab: (tabId: string) => void;
  onBreadcrumbChange?: (items: BreadcrumbItem[]) => void;
  onOpenSupportModal?: () => void;
}

export function useAdminBreadcrumb(
  label: string,
  onBreadcrumbChange?: (items: BreadcrumbItem[]) => void,
  onNavigateToTab?: (tabId: string) => void
) {
  const cbRef = useRef(onBreadcrumbChange);
  cbRef.current = onBreadcrumbChange;
  const navRef = useRef(onNavigateToTab);
  navRef.current = onNavigateToTab;
  useEffect(() => {
    cbRef.current?.([
      { label: 'Plataforma VILA', onClick: () => navRef.current?.('painel-gestao') },
      { label },
    ]);
  }, [label]);
}

export const erroMensagem = (err: unknown) =>
  err instanceof Error ? err.message : 'Não foi possível completar o pedido.';

export const formatarNumero = (n: number | null | undefined) =>
  new Intl.NumberFormat('pt-PT').format(Number(n ?? 0));

/** 'AAAA-MM-DD HH:MM:SS' -> 'DD/MM/AAAA HH:MM' (ou só a data). */
export const formatarData = (value: string | null | undefined) => {
  if (!value) return '—';
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
  if (!m) return value;
  return `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}` : ''}`;
};

export const formatarBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

// ---------- Classes ----------
export const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1455AC]/30';
export const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1455AC] hover:bg-[#0F448A] text-white text-xs font-bold px-3 py-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const btnGhost =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const btnDanger =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-xs font-semibold px-3 py-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

// ---------- Componentes ----------
export const AdminPage: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, actions, children }) => (
  <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
    <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </header>
    {children}
  </div>
);

export const Card: React.FC<{
  title?: string;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, actions, className = '', children }) => (
  <section
    className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs p-5 min-w-0 ${className}`}
  >
    {(title || actions) && (
      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
        {title && (
          <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-50">
            {title}
          </h2>
        )}
        {actions}
      </div>
    )}
    {children}
  </section>
);

export const Loading: React.FC<{ label?: string }> = ({ label = 'A carregar dados…' }) => (
  <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">{label}</p>
);

export const ErrorBox: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <p className="rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
      {message}
    </p>
  ) : null;

export const Notice: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <p className="rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
      {message}
    </p>
  ) : null;

export const KpiCard: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  onClick?: () => void;
}> = ({ label, value, hint, icon, onClick }) => (
  <div
    onClick={onClick}
    className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-2xs min-w-0 ${
      onClick ? 'cursor-pointer hover:border-[#1455AC]/40 transition-colors' : ''
    }`}
  >
    <div className="flex items-center justify-between gap-2">
      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">{label}</p>
      {icon && <span className="text-[#1455AC] shrink-0">{icon}</span>}
    </div>
    <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-50 mt-1.5 leading-none">
      {value}
    </p>
    {hint && <p className="text-[10.5px] text-slate-400 dark:text-slate-500 mt-1.5">{hint}</p>}
  </div>
);

const ESTADO_CLASS: Record<string, string> = {
  publicado: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30',
  pendente: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30',
  rascunho: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  arquivado: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30',
  rejeitado: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30',
};

export const EstadoBadge: React.FC<{ estado: string }> = ({ estado }) => (
  <span
    className={`inline-block text-[10.5px] font-bold px-2 py-0.5 rounded-md border capitalize whitespace-nowrap ${
      ESTADO_CLASS[estado] ?? ESTADO_CLASS.rascunho
    }`}
  >
    {estado.replace(/_/g, ' ')}
  </span>
);

export const Field: React.FC<{ label: string; children: React.ReactNode; className?: string }> = ({
  label,
  children,
  className = '',
}) => (
  <label className={`block space-y-1 ${className}`}>
    <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">{label}</span>
    {children}
  </label>
);

export const Modal: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    onClick={onClose}
  >
    <div
      className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">{title}</h3>
        <button type="button" onClick={onClose} className={btnGhost} aria-label="Fechar">
          Fechar
        </button>
      </div>
      {children}
    </div>
  </div>
);

// ---------- CSV ----------
const csvCell = (value: unknown) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [headers.map(csvCell).join(';')];
  for (const row of rows) {
    lines.push(headers.map((h) => csvCell(row[h])).join(';'));
  }
  return lines.join('\r\n');
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  const blob = new Blob([`\ufeff${toCsv(rows)}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
