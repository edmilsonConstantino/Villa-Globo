import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, RefreshCw } from 'lucide-react';
import { api, type TerritoryRow } from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  Field,
  KpiCard,
  Loading,
  Modal,
  Notice,
  btnGhost,
  btnPrimary,
  erroMensagem,
  formatarNumero,
  inputCls,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

/** Territórios e países: leitura do banco e edição de população/região. */
export const TerritoriosPaisesView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Territórios e Países', onBreadcrumbChange, onNavigateToTab);

  const [paises, setPaises] = useState<TerritoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pesquisa, setPesquisa] = useState('');
  const [regiao, setRegiao] = useState('');

  const [emEdicao, setEmEdicao] = useState<TerritoryRow | null>(null);
  const [formPopulacao, setFormPopulacao] = useState('');
  const [formRegiao, setFormRegiao] = useState('');
  const [saving, setSaving] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.territories({ kind: 'pais' });
      setPaises(data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const regioes = useMemo<string[]>(() => {
    const set = new Set<string>();
    for (const p of paises) {
      if (p.regiao) set.add(p.regiao);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'pt'));
  }, [paises]);

  const filtrados = useMemo(() => {
    const q = pesquisa.trim().toLowerCase();
    return paises.filter((p) => {
      if (regiao && p.regiao !== regiao) return false;
      if (!q) return true;
      return (
        p.nome.toLowerCase().includes(q) ||
        (p.iso2 ?? '').toLowerCase().includes(q)
      );
    });
  }, [paises, pesquisa, regiao]);

  const totais = useMemo(
    () =>
      paises.reduce(
        (acc, p) => ({
          populacao: acc.populacao + (p.populacao ?? 0),
          comunidades: acc.comunidades + p.comunidades,
          projetos: acc.projetos + p.projetos,
          cidadaos: acc.cidadaos + p.cidadaos,
        }),
        { populacao: 0, comunidades: 0, projetos: 0, cidadaos: 0 }
      ),
    [paises]
  );

  const abrirEdicao = (p: TerritoryRow) => {
    setEmEdicao(p);
    setFormPopulacao(p.populacao === null ? '' : String(p.populacao));
    setFormRegiao(p.regiao ?? '');
    setError(null);
    setNotice(null);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emEdicao) return;
    setSaving(true);
    setError(null);
    try {
      await api.updateTerritory(emEdicao.id, {
        populacao: formPopulacao.trim() === '' ? null : Number(formPopulacao),
        regiao: formRegiao.trim() || null,
      });
      setEmEdicao(null);
      setNotice(`Território ${emEdicao.nome} atualizado.`);
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title="Territórios e Países"
      subtitle="Países do banco, com comunidades, projetos e cidadãos ligados."
      actions={
        <button type="button" onClick={carregar} className={btnGhost} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      }
    >
      <ErrorBox message={error} />
      <Notice message={notice} />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard label="Países" value={formatarNumero(paises.length)} />
        <KpiCard label="População total" value={formatarNumero(totais.populacao)} />
        <KpiCard label="Comunidades publicadas" value={formatarNumero(totais.comunidades)} />
        <KpiCard label="Projetos publicados" value={formatarNumero(totais.projetos)} />
        <KpiCard label="Cidadãos com país" value={formatarNumero(totais.cidadaos)} />
      </div>

      <Card title={`Países (${filtrados.length})`}>
        <div className="flex flex-col sm:flex-row gap-2 mb-4">
          <input
            className={inputCls}
            placeholder="Pesquisar país ou código ISO2…"
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
          />
          <select
            className={`${inputCls} sm:max-w-[240px]`}
            value={regiao}
            onChange={(e) => setRegiao(e.target.value)}
          >
            <option value="">Todas as regiões</option>
            {regioes.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <Loading />
        ) : filtrados.length === 0 ? (
          <p className="text-xs text-slate-400">Nenhum país encontrado.</p>
        ) : (
          <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900">
                <tr>
                  <th className="py-2 pr-3">País</th>
                  <th className="py-2 pr-3">ISO2</th>
                  <th className="py-2 pr-3">Região</th>
                  <th className="py-2 pr-3">População</th>
                  <th className="py-2 pr-3">Comunidades</th>
                  <th className="py-2 pr-3">Projetos</th>
                  <th className="py-2 pr-3">Cidadãos</th>
                  <th className="py-2">Editar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtrados.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-semibold text-slate-800 dark:text-slate-100">
                      <span className="mr-1.5">{p.bandeira_url ?? ''}</span>
                      {p.nome}
                    </td>
                    <td className="py-2 pr-3 text-slate-500">{p.iso2 ?? '—'}</td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{p.regiao ?? '—'}</td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {p.populacao === null ? '—' : formatarNumero(p.populacao)}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{p.comunidades}</td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{p.projetos}</td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{p.cidadaos}</td>
                    <td className="py-2">
                      <button type="button" className={btnGhost} onClick={() => abrirEdicao(p)}>
                        <Pencil className="w-3.5 h-3.5" /> Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {emEdicao && (
        <Modal title={`Editar ${emEdicao.nome}`} onClose={() => setEmEdicao(null)}>
          <form onSubmit={guardar} className="space-y-3">
            <Field label="População">
              <input
                className={inputCls}
                type="number"
                min={0}
                value={formPopulacao}
                onChange={(e) => setFormPopulacao(e.target.value)}
              />
            </Field>
            <Field label="Região">
              <input
                className={inputCls}
                value={formRegiao}
                maxLength={80}
                placeholder="Ex.: Europa"
                onChange={(e) => setFormRegiao(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={btnGhost} onClick={() => setEmEdicao(null)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimary} disabled={saving}>
                {saving ? 'A guardar…' : 'Guardar'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AdminPage>
  );
};
