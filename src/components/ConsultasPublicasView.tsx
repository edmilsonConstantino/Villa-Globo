import React, { useCallback, useEffect, useState } from 'react';
import { Check, MessageSquareMore, RefreshCw } from 'lucide-react';
import { api, type Inquiry } from '../lib/api';
import type { DemoUser } from '../data/demoUsers';

interface ConsultasPublicasViewProps {
  currentUser?: DemoUser | null;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

const hoje = () => new Date().toISOString().slice(0, 10);

const estaFechada = (c: Inquiry) => Boolean(c.fecha_em && c.fecha_em.slice(0, 10) < hoje());

const formatarData = (value: string | null | undefined) => {
  if (!value) return '—';
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value;
};

/** Página pública de consultas: qualquer pessoa vê; só quem tem sessão vota. */
export const ConsultasPublicasView: React.FC<ConsultasPublicasViewProps> = ({
  currentUser,
  onOpenAuth,
}) => {
  const [consultas, setConsultas] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setConsultas((await api.inquiries()).data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as consultas.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Recarrega ao abrir a página e quando a sessão muda (para mostrar o voto do cidadão).
  useEffect(() => {
    carregar();
  }, [carregar, currentUser?.id]);

  const votar = async (consulta: Inquiry, idx: number) => {
    if (!currentUser) {
      onOpenAuth?.('login');
      return;
    }
    setBusyId(consulta.id);
    setError(null);
    setNotice(null);
    try {
      const { data } = await api.voteInquiry(consulta.id, idx);
      setConsultas((prev) => prev.map((c) => (c.id === data.id ? data : c)));
      setNotice('Voto registado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registar o voto.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-4 sm:pt-6 pb-10 space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
            Consultas Públicas
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            Vê as consultas abertas e vota na opção que preferes. Cada pessoa vota uma vez por
            consulta.
          </p>
        </div>
        <button
          type="button"
          onClick={carregar}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </header>

      {error && (
        <p className="rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
          A carregar consultas…
        </p>
      ) : consultas.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center space-y-2">
          <MessageSquareMore className="w-8 h-8 text-[#1455AC] mx-auto" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
            Ainda não há consultas públicas.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Volta mais tarde para participar nas próximas votações.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {consultas.map((c) => {
            const fechada = estaFechada(c);
            const max = Math.max(...c.votos, 1);
            return (
              <section
                key={c.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs p-5 min-w-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-50">
                      {c.pergunta}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {c.pais_nome ?? 'Global'} · {formatarData(c.abre_em)}
                      {c.fecha_em ? ` até ${formatarData(c.fecha_em)}` : ''} · {c.total_votos}{' '}
                      {c.total_votos === 1 ? 'voto' : 'votos'}
                    </p>
                  </div>
                  <span
                    className={`inline-block text-[10.5px] font-bold px-2 py-0.5 rounded-md border whitespace-nowrap ${
                      fechada
                        ? 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30'
                    }`}
                  >
                    {fechada ? 'Fechada' : 'Aberta'}
                  </span>
                </div>

                {c.contexto && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">{c.contexto}</p>
                )}

                <ul className="mt-3 space-y-2.5">
                  {c.opcoes.map((opcao, idx) => {
                    const votos = c.votos[idx] ?? 0;
                    const escolhida = c.meu_voto === idx;
                    const podeVotar = !fechada && !escolhida;
                    return (
                      <li key={idx} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span
                            className={
                              escolhida
                                ? 'font-bold text-[#1455AC] dark:text-blue-300'
                                : 'text-slate-700 dark:text-slate-200'
                            }
                          >
                            {opcao}
                            {escolhida && <Check className="inline w-3.5 h-3.5 ml-1" />}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 shrink-0">
                            {votos} ({c.total_votos ? Math.round((votos / c.total_votos) * 100) : 0}%)
                            {podeVotar && (
                              <button
                                type="button"
                                disabled={busyId === c.id}
                                onClick={() => votar(c, idx)}
                                className="ml-2 text-[#1455AC] dark:text-blue-300 font-bold hover:underline cursor-pointer disabled:opacity-50"
                              >
                                Votar
                              </button>
                            )}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              escolhida ? 'bg-[#1455AC]' : 'bg-slate-400 dark:bg-slate-500'
                            }`}
                            style={{ width: `${(votos / max) * 100}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {!currentUser && !fechada && (
                  <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => onOpenAuth?.('login')}
                      className="font-bold text-[#1455AC] dark:text-blue-300 hover:underline cursor-pointer"
                    >
                      Entra
                    </button>{' '}
                    para votar.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ConsultasPublicasView;
