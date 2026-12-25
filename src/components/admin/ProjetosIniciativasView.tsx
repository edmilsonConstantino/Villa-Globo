import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Check, RefreshCw, X } from 'lucide-react';
import { api, type Project, type ProjectState } from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  EstadoBadge,
  Field,
  Loading,
  Modal,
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

const ESTADOS: ProjectState[] = ['pendente', 'publicado', 'rascunho', 'arquivado', 'rejeitado'];

/** Projetos e iniciativas: moderação, estado e registo de medições. */
export const ProjetosIniciativasView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Projetos e Iniciativas', onBreadcrumbChange, onNavigateToTab);

  const [estado, setEstado] = useState<ProjectState>('pendente');
  const [projetos, setProjetos] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [medicaoProj, setMedicaoProj] = useState<Project | null>(null);
  const [medNome, setMedNome] = useState('');
  const [medValor, setMedValor] = useState('');
  const [medUnidade, setMedUnidade] = useState('');
  const [saving, setSaving] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProjetos((await api.projects({ estado })).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setLoading(false);
    }
  }, [estado]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const moderar = async (id: string, acao: 'aprovar' | 'rejeitar') => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await (acao === 'aprovar' ? api.approveProject(id) : api.rejectProject(id));
      setNotice(`Projeto ${acao === 'aprovar' ? 'aprovado' : 'rejeitado'}.`);
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  const mudarEstado = async (proj: Project, novo: ProjectState) => {
    setBusyId(proj.id);
    setError(null);
    setNotice(null);
    try {
      await api.updateProject(proj.id, { estado: novo });
      setNotice(`Estado de "${proj.nome}" mudou para ${novo}.`);
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  const abrirMedicao = (proj: Project) => {
    setMedicaoProj(proj);
    setMedNome('');
    setMedValor('');
    setMedUnidade('');
    setError(null);
    setNotice(null);
  };

  const guardarMedicao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medicaoProj) return;
    if (medNome.trim().length < 2 || medValor === '') {
      setError('Escreve o nome da medição e o valor.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.addProjectMetric(medicaoProj.id, {
        nome: medNome.trim(),
        valor: Number(medValor),
        unidade: medUnidade.trim() || undefined,
      });
      setNotice(`Medição registada em "${medicaoProj.nome}".`);
      setMedicaoProj(null);
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title="Projetos e Iniciativas"
      subtitle="Aprova projetos pendentes e regista medições de impacto."
      actions={
        <button type="button" onClick={carregar} className={btnGhost} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      }
    >
      <ErrorBox message={error} />
      <Notice message={notice} />

      <div className="flex flex-wrap gap-1.5">
        {ESTADOS.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => setEstado(e)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
              estado === e
                ? 'bg-[#1455AC] text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            {e}
          </button>
        ))}
      </div>

      <Card title={`Projetos (${projetos.length})`}>
        {loading ? (
          <Loading />
        ) : projetos.length === 0 ? (
          <p className="text-xs text-slate-400">Sem projetos neste estado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Projeto</th>
                  <th className="py-2 pr-3">Território</th>
                  <th className="py-2 pr-3">Criador</th>
                  <th className="py-2 pr-3">Progresso</th>
                  <th className="py-2 pr-3">Medições / Valor</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {projetos.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3">
                      <p className="font-bold text-slate-800 dark:text-slate-100">{p.nome}</p>
                      <p className="text-[10.5px] text-slate-400 capitalize">
                        {p.tema.replace(/_/g, ' ')} · {formatarData(p.criado_em)}
                      </p>
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {p.territorio_nome ?? '—'}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {p.criador_nome ?? '—'}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {p.progresso}%
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {p.medicoes} · {formatarNumero(p.valor_total)}
                    </td>
                    <td className="py-2 pr-3">
                      <EstadoBadge estado={p.estado} />
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {p.estado === 'pendente' && (
                          <>
                            <button
                              type="button"
                              className={btnPrimary}
                              disabled={busyId === p.id}
                              onClick={() => moderar(p.id, 'aprovar')}
                            >
                              <Check className="w-3.5 h-3.5" /> Aprovar
                            </button>
                            <button
                              type="button"
                              className={btnGhost}
                              disabled={busyId === p.id}
                              onClick={() => moderar(p.id, 'rejeitar')}
                            >
                              <X className="w-3.5 h-3.5" /> Rejeitar
                            </button>
                          </>
                        )}
                        {p.estado !== 'pendente' &&
                          p.estado !== 'rejeitado' &&
                          p.estado !== 'arquivado' && (
                            <button
                              type="button"
                              className={btnGhost}
                              disabled={busyId === p.id}
                              onClick={() => abrirMedicao(p)}
                            >
                              <Activity className="w-3.5 h-3.5" /> Medição
                            </button>
                          )}
                        <select
                          className={`${inputCls} w-auto`}
                          value={p.estado}
                          disabled={busyId === p.id}
                          onChange={(e) => mudarEstado(p, e.target.value as ProjectState)}
                          aria-label="Mudar estado"
                        >
                          {ESTADOS.map((e) => (
                            <option key={e} value={e}>
                              {e}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {medicaoProj && (
        <Modal title={`Nova medição · ${medicaoProj.nome}`} onClose={() => setMedicaoProj(null)}>
          <form onSubmit={guardarMedicao} className="space-y-3">
            <Field label="Nome da medição">
              <input
                className={inputCls}
                value={medNome}
                maxLength={120}
                placeholder="Ex.: árvores plantadas"
                onChange={(e) => setMedNome(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Valor">
                <input
                  className={inputCls}
                  type="number"
                  step="any"
                  value={medValor}
                  onChange={(e) => setMedValor(e.target.value)}
                />
              </Field>
              <Field label="Unidade">
                <input
                  className={inputCls}
                  value={medUnidade}
                  maxLength={40}
                  placeholder="Ex.: unidades"
                  onChange={(e) => setMedUnidade(e.target.value)}
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={btnGhost} onClick={() => setMedicaoProj(null)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimary} disabled={saving}>
                {saving ? 'A guardar…' : 'Registar medição'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AdminPage>
  );
};
