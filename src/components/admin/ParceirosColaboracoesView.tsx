import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  api,
  type Partner,
  type Partnership,
  type Project,
  type TerritoryRow,
} from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  Field,
  Loading,
  Modal,
  Notice,
  btnDanger,
  btnGhost,
  btnPrimary,
  erroMensagem,
  inputCls,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

/** Parceiros e colaborações: parceiros, alianças com projetos. */
export const ParceirosColaboracoesView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Parceiros e Colaborações', onBreadcrumbChange, onNavigateToTab);

  const [parceiros, setParceiros] = useState<Partner[]>([]);
  const [aliancas, setAliancas] = useState<Partnership[]>([]);
  const [projetos, setProjetos] = useState<Project[]>([]);
  const [paises, setPaises] = useState<TerritoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [aApagar, setAApagar] = useState<string | null>(null);

  const [modalParceiro, setModalParceiro] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [formNome, setFormNome] = useState('');
  const [formTipo, setFormTipo] = useState('');
  const [formPais, setFormPais] = useState('');
  const [formWebsite, setFormWebsite] = useState('');
  const [formDescricao, setFormDescricao] = useState('');
  const [saving, setSaving] = useState(false);

  const [modalAlianca, setModalAlianca] = useState(false);
  const [alParceiro, setAlParceiro] = useState('');
  const [alProjeto, setAlProjeto] = useState('');
  const [alTipo, setAlTipo] = useState('Cofinanciamento');

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, a, pr] = await Promise.all([
        api.partners(),
        api.partnerships(),
        api.projects(),
      ]);
      setParceiros(p.data);
      setAliancas(a.data);
      setProjetos(pr.data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    api
      .territories({ kind: 'pais' })
      .then((res) => setPaises(res.data))
      .catch(() => setPaises([]));
  }, []);

  const abrirParceiro = (parceiro?: Partner) => {
    setEditandoId(parceiro?.id ?? null);
    setFormNome(parceiro?.nome ?? '');
    setFormTipo(parceiro?.tipo ?? '');
    setFormPais(parceiro?.pais_id ?? '');
    setFormWebsite(parceiro?.website ?? '');
    setFormDescricao(parceiro?.descricao ?? '');
    setError(null);
    setNotice(null);
    setModalParceiro(true);
  };

  const guardarParceiro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formNome.trim().length < 2) {
      setError('Escreve o nome do parceiro.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const pais = paises.find((p) => p.id === formPais);
      const input = {
        nome: formNome.trim(),
        tipo: formTipo.trim() || undefined,
        pais_id: pais?.id,
        website: formWebsite.trim() || undefined,
        descricao: formDescricao.trim() || undefined,
      };
      if (editandoId) {
        await api.updatePartner(editandoId, input);
        setNotice('Parceiro atualizado.');
      } else {
        await api.createPartner(input);
        setNotice('Parceiro criado.');
      }
      setModalParceiro(false);
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setSaving(false);
    }
  };

  const apagarParceiro = async (id: string) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await api.deletePartner(id);
      setAApagar(null);
      setNotice('Parceiro apagado.');
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  const abrirAlianca = () => {
    setAlParceiro(parceiros[0]?.id ?? '');
    setAlProjeto(projetos[0]?.id ?? '');
    setAlTipo('Cofinanciamento');
    setError(null);
    setNotice(null);
    setModalAlianca(true);
  };

  const criarAlianca = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alParceiro || !alProjeto) {
      setError('Escolhe o parceiro e o projeto.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.createPartnership({
        parceiro_id: alParceiro,
        projeto_id: alProjeto,
        tipo: alTipo.trim() || undefined,
      });
      setModalAlianca(false);
      setNotice('Aliança criada.');
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setSaving(false);
    }
  };

  const apagarAlianca = async (id: string) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await api.deletePartnership(id);
      setNotice('Aliança apagada.');
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminPage
      title="Parceiros e Colaborações"
      subtitle="Parceiros e alianças com projetos reais da plataforma."
      actions={
        <>
          <button type="button" className={btnPrimary} onClick={() => abrirParceiro()}>
            <Plus className="w-3.5 h-3.5" /> Novo parceiro
          </button>
          <button type="button" className={btnGhost} onClick={abrirAlianca}>
            <Plus className="w-3.5 h-3.5" /> Nova aliança
          </button>
          <button type="button" onClick={carregar} className={btnGhost} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <Notice message={notice} />

      {loading ? (
        <Loading />
      ) : (
        <>
          <Card title={`Parceiros (${parceiros.length})`}>
            {parceiros.length === 0 ? (
              <p className="text-xs text-slate-400">Ainda não há parceiros.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      <th className="py-2 pr-3">Nome</th>
                      <th className="py-2 pr-3">Tipo</th>
                      <th className="py-2 pr-3">País</th>
                      <th className="py-2 pr-3">Site</th>
                      <th className="py-2 pr-3">Alianças</th>
                      <th className="py-2">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parceiros.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3 font-bold text-slate-800 dark:text-slate-100">
                          {p.logo_url ?? ''} {p.nome}
                        </td>
                        <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{p.tipo ?? '—'}</td>
                        <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                          {p.pais_nome ?? '—'}
                        </td>
                        <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{p.website ?? '—'}</td>
                        <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{p.aliancas}</td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-1.5">
                            <button type="button" className={btnGhost} onClick={() => abrirParceiro(p)}>
                              <Pencil className="w-3.5 h-3.5" /> Editar
                            </button>
                            {aApagar === p.id ? (
                              <>
                                <button
                                  type="button"
                                  className={btnDanger}
                                  disabled={busyId === p.id}
                                  onClick={() => apagarParceiro(p.id)}
                                >
                                  Confirmar
                                </button>
                                <button type="button" className={btnGhost} onClick={() => setAApagar(null)}>
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className={btnDanger}
                                onClick={() => setAApagar(p.id)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title={`Alianças (${aliancas.length})`}>
            {aliancas.length === 0 ? (
              <p className="text-xs text-slate-400">Ainda não há alianças.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      <th className="py-2 pr-3">Parceiro</th>
                      <th className="py-2 pr-3">Projeto</th>
                      <th className="py-2 pr-3">Tipo</th>
                      <th className="py-2 pr-3">Território</th>
                      <th className="py-2">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {aliancas.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2 pr-3 font-bold text-slate-800 dark:text-slate-100">
                          {a.parceiro_nome}
                        </td>
                        <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{a.projeto_nome}</td>
                        <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{a.tipo ?? '—'}</td>
                        <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                          {a.territorio_nome ?? '—'}
                        </td>
                        <td className="py-2">
                          <button
                            type="button"
                            className={btnDanger}
                            disabled={busyId === a.id}
                            onClick={() => apagarAlianca(a.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Apagar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {modalParceiro && (
        <Modal
          title={editandoId ? 'Editar parceiro' : 'Novo parceiro'}
          onClose={() => setModalParceiro(false)}
        >
          <form onSubmit={guardarParceiro} className="space-y-3">
            <Field label="Nome">
              <input
                className={inputCls}
                value={formNome}
                maxLength={140}
                onChange={(e) => setFormNome(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tipo">
                <input
                  className={inputCls}
                  value={formTipo}
                  maxLength={80}
                  placeholder="Ex.: Fundação"
                  onChange={(e) => setFormTipo(e.target.value)}
                />
              </Field>
              <Field label="País">
                <select className={inputCls} value={formPais} onChange={(e) => setFormPais(e.target.value)}>
                  <option value="">Sem país</option>
                  {paises.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Website">
              <input
                className={inputCls}
                value={formWebsite}
                maxLength={300}
                placeholder="https://"
                onChange={(e) => setFormWebsite(e.target.value)}
              />
            </Field>
            <Field label="Descrição">
              <textarea
                className={inputCls}
                rows={3}
                maxLength={2000}
                value={formDescricao}
                onChange={(e) => setFormDescricao(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={btnGhost} onClick={() => setModalParceiro(false)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimary} disabled={saving}>
                {saving ? 'A guardar…' : 'Guardar'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {modalAlianca && (
        <Modal title="Nova aliança" onClose={() => setModalAlianca(false)}>
          <form onSubmit={criarAlianca} className="space-y-3">
            <Field label="Parceiro">
              <select className={inputCls} value={alParceiro} onChange={(e) => setAlParceiro(e.target.value)}>
                <option value="">Escolher parceiro…</option>
                {parceiros.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Projeto">
              <select className={inputCls} value={alProjeto} onChange={(e) => setAlProjeto(e.target.value)}>
                <option value="">Escolher projeto…</option>
                {projetos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tipo de aliança">
              <input
                className={inputCls}
                value={alTipo}
                maxLength={80}
                onChange={(e) => setAlTipo(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={btnGhost} onClick={() => setModalAlianca(false)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimary} disabled={saving}>
                {saving ? 'A criar…' : 'Criar aliança'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AdminPage>
  );
};
