import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, RefreshCw, X } from 'lucide-react';
import {
  api,
  PAPEL_LABEL,
  type AdminUser,
  type Community,
  type CommunityState,
  type Papel,
} from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  EstadoBadge,
  Loading,
  Notice,
  btnGhost,
  btnPrimary,
  erroMensagem,
  formatarData,
  formatarNumero,
  inputCls,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

const ESTADOS: CommunityState[] = ['pendente', 'publicado', 'rascunho', 'arquivado', 'rejeitado'];
const PAPEIS: Papel[] = ['cidadao', 'moderador_comunidade', 'parceiro', 'gestor'];

/** Utilizadores (papéis) e comunidades (moderação) com dados reais. */
export const UtilizadoresComunidadesView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Utilizadores e Comunidades', onBreadcrumbChange, onNavigateToTab);

  const [tab, setTab] = useState<'utilizadores' | 'comunidades'>('comunidades');
  const [utilizadores, setUtilizadores] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [pesquisa, setPesquisa] = useState('');
  const [papelFiltro, setPapelFiltro] = useState('');

  const [estado, setEstado] = useState<CommunityState>('pendente');
  const [comunidades, setComunidades] = useState<Community[]>([]);
  const [comLoading, setComLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const carregarUtilizadores = useCallback(async () => {
    setUsersLoading(true);
    setError(null);
    try {
      setUtilizadores((await api.adminUsers()).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const carregarComunidades = useCallback(async () => {
    setComLoading(true);
    setError(null);
    try {
      setComunidades((await api.communities({ estado })).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setComLoading(false);
    }
  }, [estado]);

  useEffect(() => {
    carregarUtilizadores();
  }, [carregarUtilizadores]);

  useEffect(() => {
    carregarComunidades();
  }, [carregarComunidades]);

  const usersFiltrados = useMemo(() => {
    const q = pesquisa.trim().toLowerCase();
    return utilizadores.filter((u) => {
      if (papelFiltro && u.papel !== papelFiltro) return false;
      if (!q) return true;
      return (
        u.nome.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q)
      );
    });
  }, [utilizadores, pesquisa, papelFiltro]);

  const mudarPapel = async (user: AdminUser, papel: Papel) => {
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      await api.updateUserRole(user.id, papel);
      setUtilizadores((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, papel } : u))
      );
      setNotice(`Papel de ${user.nome} alterado para ${PAPEL_LABEL[papel]}.`);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  const moderarComunidade = async (id: string, acao: 'aprovar' | 'rejeitar') => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await (acao === 'aprovar' ? api.approveCommunity(id) : api.rejectCommunity(id));
      setNotice(`Comunidade ${acao === 'aprovar' ? 'aprovada' : 'rejeitada'}.`);
      await carregarComunidades();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminPage
      title="Utilizadores e Comunidades"
      subtitle="Contas, papéis e moderação das comunidades."
      actions={
        <>
          <button
            type="button"
            className={tab === 'comunidades' ? btnPrimary : btnGhost}
            onClick={() => setTab('comunidades')}
          >
            Comunidades
          </button>
          <button
            type="button"
            className={tab === 'utilizadores' ? btnPrimary : btnGhost}
            onClick={() => setTab('utilizadores')}
          >
            Utilizadores ({utilizadores.length})
          </button>
          <button
            type="button"
            className={btnGhost}
            onClick={() => (tab === 'utilizadores' ? carregarUtilizadores() : carregarComunidades())}
          >
            <RefreshCw className="w-3.5 h-3.5" /> Atualizar
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <Notice message={notice} />

      {tab === 'utilizadores' ? (
        <Card title={`Utilizadores (${usersFiltrados.length})`}>
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <input
              className={inputCls}
              placeholder="Pesquisar por nome, email ou handle…"
              value={pesquisa}
              onChange={(e) => setPesquisa(e.target.value)}
            />
            <select
              className={`${inputCls} sm:max-w-[240px]`}
              value={papelFiltro}
              onChange={(e) => setPapelFiltro(e.target.value)}
            >
              <option value="">Todos os papéis</option>
              {PAPEIS.map((p) => (
                <option key={p} value={p}>
                  {PAPEL_LABEL[p]}
                </option>
              ))}
            </select>
          </div>

          {usersLoading ? (
            <Loading />
          ) : usersFiltrados.length === 0 ? (
            <p className="text-xs text-slate-400">Nenhum utilizador encontrado.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Nome</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">País</th>
                    <th className="py-2 pr-3">Com./Proj.</th>
                    <th className="py-2 pr-3">Registo</th>
                    <th className="py-2">Papel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {usersFiltrados.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 pr-3">
                        <p className="font-bold text-slate-800 dark:text-slate-100">{u.nome}</p>
                        <p className="text-[10.5px] text-slate-400">@{u.handle}</p>
                      </td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{u.email}</td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                        {u.pais_iso2 ? `${u.pais_bandeira ?? ''} ${u.pais_nome ?? u.pais_iso2}`.trim() : '—'}
                      </td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                        {u.comunidades} / {u.projetos}
                      </td>
                      <td className="py-2 pr-3 text-slate-500">{formatarData(u.criado_em)}</td>
                      <td className="py-2">
                        <select
                          className={`${inputCls} min-w-[170px]`}
                          value={u.papel}
                          disabled={busyId === u.id}
                          onChange={(e) => mudarPapel(u, e.target.value as Papel)}
                        >
                          {PAPEIS.map((p) => (
                            <option key={p} value={p}>
                              {PAPEL_LABEL[p]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card
          title={`Comunidades (${comunidades.length})`}
          actions={
            <div className="flex flex-wrap gap-1.5">
              {ESTADOS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEstado(e)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer ${
                    estado === e
                      ? 'bg-[#1455AC] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          }
        >
          {comLoading ? (
            <Loading />
          ) : comunidades.length === 0 ? (
            <p className="text-xs text-slate-400">Sem comunidades neste estado.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Comunidade</th>
                    <th className="py-2 pr-3">Tema</th>
                    <th className="py-2 pr-3">País</th>
                    <th className="py-2 pr-3">Criador</th>
                    <th className="py-2 pr-3">Membros</th>
                    <th className="py-2 pr-3">Estado</th>
                    <th className="py-2">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {comunidades.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 pr-3 font-bold text-slate-800 dark:text-slate-100">
                        {c.nome}
                      </td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300 capitalize">
                        {c.tema.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                        {c.pais_nome ?? '—'}
                      </td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                        {c.criador_nome}
                      </td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                        {formatarNumero(c.membros)}
                      </td>
                      <td className="py-2 pr-3">
                        <EstadoBadge estado={c.estado} />
                      </td>
                      <td className="py-2">
                        {c.estado === 'pendente' ? (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              className={btnPrimary}
                              disabled={busyId === c.id}
                              onClick={() => moderarComunidade(c.id, 'aprovar')}
                            >
                              <Check className="w-3.5 h-3.5" /> Aprovar
                            </button>
                            <button
                              type="button"
                              className={btnGhost}
                              disabled={busyId === c.id}
                              onClick={() => moderarComunidade(c.id, 'rejeitar')}
                            >
                              <X className="w-3.5 h-3.5" /> Rejeitar
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </AdminPage>
  );
};
