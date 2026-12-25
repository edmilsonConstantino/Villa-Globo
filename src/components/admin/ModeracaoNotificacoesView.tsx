import React, { useCallback, useEffect, useState } from 'react';
import { Check, X, Send, RefreshCw } from 'lucide-react';
import {
  api,
  type AdminNotification,
  type AdminUser,
  type Community,
  type NewsArticle,
  type Project,
} from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  Field,
  Loading,
  Notice,
  btnGhost,
  btnPrimary,
  erroMensagem,
  formatarData,
  inputCls,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

type Pendentes = {
  comunidades: Community[];
  projetos: Project[];
  artigos: NewsArticle[];
};

/** Ecrã principal do painel: fila de moderação e notificações. */
export const ModeracaoNotificacoesView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Moderação e Notificações', onBreadcrumbChange, onNavigateToTab);

  const [pendentes, setPendentes] = useState<Pendentes>({
    comunidades: [],
    projetos: [],
    artigos: [],
  });
  const [notificacoes, setNotificacoes] = useState<AdminNotification[]>([]);
  const [utilizadores, setUtilizadores] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [destinoId, setDestinoId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [sending, setSending] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [comunidades, projetos, artigos, notifs, users] = await Promise.all([
        api.communities({ estado: 'pendente' }),
        api.projects({ estado: 'pendente' }),
        api.news({ estado: 'pendente' }),
        api.adminNotifications(),
        api.adminUsers(),
      ]);
      setPendentes({
        comunidades: comunidades.data,
        projetos: projetos.data,
        artigos: artigos.data,
      });
      setNotificacoes(notifs.data);
      setUtilizadores(users.data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const moderar = async (
    tipo: 'comunidade' | 'projeto' | 'artigo',
    id: string,
    acao: 'aprovar' | 'rejeitar'
  ) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      if (tipo === 'comunidade') {
        await (acao === 'aprovar' ? api.approveCommunity(id) : api.rejectCommunity(id));
      } else if (tipo === 'projeto') {
        await (acao === 'aprovar' ? api.approveProject(id) : api.rejectProject(id));
      } else {
        await (acao === 'aprovar' ? api.approveArticle(id) : api.rejectArticle(id));
      }
      setNotice(`Item ${acao === 'aprovar' ? 'aprovado' : 'rejeitado'} com sucesso.`);
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  const enviarNotificacao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destinoId || titulo.trim().length < 2) {
      setError('Escolhe o destinatário e escreve o título.');
      return;
    }
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      await api.createAdminNotification({
        destino_id: destinoId,
        titulo: titulo.trim(),
        descricao: descricao.trim(),
      });
      setTitulo('');
      setDescricao('');
      setNotice('Notificação enviada.');
      setNotificacoes((await api.adminNotifications()).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setSending(false);
    }
  };

  const totalPendentes =
    pendentes.comunidades.length + pendentes.projetos.length + pendentes.artigos.length;

  return (
    <AdminPage
      title="Moderação e Notificações"
      subtitle="Aprova ou rejeita o que está à espera e envia avisos aos utilizadores."
      actions={
        <button type="button" onClick={carregar} className={btnGhost} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      }
    >
      <ErrorBox message={error} />
      <Notice message={notice} />

      {loading && notificacoes.length === 0 && totalPendentes === 0 ? (
        <Loading />
      ) : (
        <>
          {/* Fila de moderação */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card title={`Comunidades pendentes (${pendentes.comunidades.length})`}>
              {pendentes.comunidades.length === 0 ? (
                <p className="text-xs text-slate-400">Nada pendente.</p>
              ) : (
                <ul className="space-y-2.5">
                  {pendentes.comunidades.map((c) => (
                    <li key={c.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 space-y-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{c.nome}</p>
                      <p className="text-[11px] text-slate-500">
                        {c.tema} · {c.pais_nome ?? 'Sem país'} · {c.criador_nome}
                      </p>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          className={btnPrimary}
                          disabled={busyId === c.id}
                          onClick={() => moderar('comunidade', c.id, 'aprovar')}
                        >
                          <Check className="w-3.5 h-3.5" /> Aprovar
                        </button>
                        <button
                          type="button"
                          className={btnGhost}
                          disabled={busyId === c.id}
                          onClick={() => moderar('comunidade', c.id, 'rejeitar')}
                        >
                          <X className="w-3.5 h-3.5" /> Rejeitar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => onNavigateToTab('gestao-utilizadores')}
                className="mt-3 text-[11px] font-bold text-[#1455AC] hover:underline cursor-pointer"
              >
                Ver todas as comunidades →
              </button>
            </Card>

            <Card title={`Projetos pendentes (${pendentes.projetos.length})`}>
              {pendentes.projetos.length === 0 ? (
                <p className="text-xs text-slate-400">Nada pendente.</p>
              ) : (
                <ul className="space-y-2.5">
                  {pendentes.projetos.map((p) => (
                    <li key={p.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 space-y-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{p.nome}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.tema} · {p.territorio_nome ?? 'Sem território'} · {p.criador_nome ?? '—'}
                      </p>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          className={btnPrimary}
                          disabled={busyId === p.id}
                          onClick={() => moderar('projeto', p.id, 'aprovar')}
                        >
                          <Check className="w-3.5 h-3.5" /> Aprovar
                        </button>
                        <button
                          type="button"
                          className={btnGhost}
                          disabled={busyId === p.id}
                          onClick={() => moderar('projeto', p.id, 'rejeitar')}
                        >
                          <X className="w-3.5 h-3.5" /> Rejeitar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => onNavigateToTab('projetos-iniciativas')}
                className="mt-3 text-[11px] font-bold text-[#1455AC] hover:underline cursor-pointer"
              >
                Ver todos os projetos →
              </button>
            </Card>

            <Card title={`Artigos pendentes (${pendentes.artigos.length})`}>
              {pendentes.artigos.length === 0 ? (
                <p className="text-xs text-slate-400">Nada pendente.</p>
              ) : (
                <ul className="space-y-2.5">
                  {pendentes.artigos.map((a) => (
                    <li key={a.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 space-y-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{a.titulo}</p>
                      <p className="text-[11px] text-slate-500">
                        {a.tema ?? 'sem tema'} · {a.territorio_nome ?? 'Sem território'} · {a.autor_nome ?? '—'}
                      </p>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          className={btnPrimary}
                          disabled={busyId === a.id}
                          onClick={() => moderar('artigo', a.id, 'aprovar')}
                        >
                          <Check className="w-3.5 h-3.5" /> Aprovar
                        </button>
                        <button
                          type="button"
                          className={btnGhost}
                          disabled={busyId === a.id}
                          onClick={() => moderar('artigo', a.id, 'rejeitar')}
                        >
                          <X className="w-3.5 h-3.5" /> Rejeitar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[11px] text-slate-400">
                Os artigos publicados aparecem no ecrã público Mundo em Movimento.
              </p>
            </Card>
          </div>

          {/* Notificações */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title={`Notificações recentes (${notificacoes.length})`}>
              {notificacoes.length === 0 ? (
                <p className="text-xs text-slate-400">Ainda não há notificações.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {notificacoes.slice(0, 12).map((n) => (
                    <li key={n.id} className="py-2.5">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{n.titulo}</p>
                      {n.descricao && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{n.descricao}</p>
                      )}
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Para {n.destino_nome ?? '—'} · {formatarData(n.criado_em)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Enviar notificação">
              <form onSubmit={enviarNotificacao} className="space-y-3">
                <Field label="Destinatário">
                  <select
                    className={inputCls}
                    value={destinoId}
                    onChange={(e) => setDestinoId(e.target.value)}
                  >
                    <option value="">Escolher utilizador…</option>
                    {utilizadores.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome} ({u.email})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Título">
                  <input
                    className={inputCls}
                    value={titulo}
                    maxLength={160}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Ex.: Novo evento na tua região"
                  />
                </Field>
                <Field label="Descrição (opcional)">
                  <textarea
                    className={inputCls}
                    rows={3}
                    maxLength={1000}
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                  />
                </Field>
                <button type="submit" className={btnPrimary} disabled={sending}>
                  <Send className="w-3.5 h-3.5" />
                  {sending ? 'A enviar…' : 'Enviar notificação'}
                </button>
              </form>
            </Card>
          </div>
        </>
      )}
    </AdminPage>
  );
};
