import React, { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, type Inquiry, type ProjectState, type TerritoryRow } from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  EstadoBadge,
  Field,
  Loading,
  Modal,
  Notice,
  btnDanger,
  btnGhost,
  btnPrimary,
  erroMensagem,
  formatarData,
  inputCls,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

const ESTADOS: ProjectState[] = ['publicado', 'rascunho', 'pendente', 'arquivado', 'rejeitado'];

/** Participação e consultas: criar, publicar, apagar e votar. */
export const ParticipacaoConsultasView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Participação e Consultas', onBreadcrumbChange, onNavigateToTab);

  const [estado, setEstado] = useState<ProjectState>('publicado');
  const [consultas, setConsultas] = useState<Inquiry[]>([]);
  const [paises, setPaises] = useState<TerritoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [aApagar, setAApagar] = useState<string | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [formPergunta, setFormPergunta] = useState('');
  const [formContexto, setFormContexto] = useState('');
  const [formOpcoes, setFormOpcoes] = useState('');
  const [formPais, setFormPais] = useState('');
  const [formFecha, setFormFecha] = useState('');
  const [formEstado, setFormEstado] = useState<ProjectState>('publicado');
  const [saving, setSaving] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setConsultas((await api.inquiries({ estado })).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setLoading(false);
    }
  }, [estado]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    api
      .territories({ kind: 'pais' })
      .then((res) => setPaises(res.data))
      .catch(() => setPaises([]));
  }, []);

  const abrirModal = () => {
    setFormPergunta('');
    setFormContexto('');
    setFormOpcoes('');
    setFormPais('');
    setFormFecha('');
    setFormEstado('publicado');
    setError(null);
    setNotice(null);
    setModalAberto(true);
  };

  const criar = async (e: React.FormEvent) => {
    e.preventDefault();
    const opcoes = formOpcoes
      .split('\n')
      .map((o) => o.trim())
      .filter(Boolean);
    if (formPergunta.trim().length < 2) {
      setError('Escreve a pergunta da consulta.');
      return;
    }
    if (opcoes.length < 2 || opcoes.length > 8) {
      setError('Escreve entre 2 e 8 opções, uma por linha.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const pais = paises.find((p) => p.id === formPais);
      await api.createInquiry({
        pergunta: formPergunta.trim(),
        contexto: formContexto.trim() || undefined,
        opcoes,
        pais_id: pais?.id,
        fecha_em: formFecha || undefined,
        estado: formEstado,
      });
      setModalAberto(false);
      setNotice('Consulta criada.');
      if (formEstado !== estado) setEstado(formEstado);
      else await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setSaving(false);
    }
  };

  const mudarEstado = async (consulta: Inquiry, novo: ProjectState) => {
    setBusyId(consulta.id);
    setError(null);
    setNotice(null);
    try {
      await api.updateInquiry(consulta.id, { estado: novo });
      setNotice('Estado da consulta atualizado.');
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  const apagar = async (id: string) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await api.deleteInquiry(id);
      setAApagar(null);
      setNotice('Consulta apagada.');
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  const votar = async (consulta: Inquiry, idx: number) => {
    setBusyId(consulta.id);
    setError(null);
    setNotice(null);
    try {
      const { data } = await api.voteInquiry(consulta.id, idx);
      setConsultas((prev) => prev.map((c) => (c.id === data.id ? data : c)));
      setNotice('Voto registado.');
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminPage
      title="Participação e Consultas"
      subtitle="Consultas públicas ligadas a votos reais dos cidadãos."
      actions={
        <>
          <button type="button" className={btnPrimary} onClick={abrirModal}>
            <Plus className="w-3.5 h-3.5" /> Nova consulta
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

      {loading ? (
        <Loading />
      ) : consultas.length === 0 ? (
        <Card>
          <p className="text-xs text-slate-400">Ainda não há consultas neste estado.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {consultas.map((c) => {
            const max = Math.max(...c.votos, 1);
            return (
              <Card key={c.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">{c.pergunta}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {c.pais_nome ?? 'Global'} · {formatarData(c.abre_em)}
                      {c.fecha_em ? ` até ${formatarData(c.fecha_em)}` : ''} · {c.total_votos} votos
                    </p>
                  </div>
                  <EstadoBadge estado={c.estado} />
                </div>
                {c.contexto && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">{c.contexto}</p>
                )}

                <ul className="mt-3 space-y-2">
                  {c.opcoes.map((opcao, idx) => {
                    const votos = c.votos[idx] ?? 0;
                    const escolhida = c.meu_voto === idx;
                    const podeVotar = c.estado === 'publicado' && !escolhida;
                    return (
                      <li key={idx} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className={escolhida ? 'font-bold text-[#1455AC]' : 'text-slate-700 dark:text-slate-200'}>
                            {opcao}
                            {escolhida ? ' ✓' : ''}
                          </span>
                          <span className="text-slate-500">
                            {votos} ({c.total_votos ? Math.round((votos / c.total_votos) * 100) : 0}%)
                            {podeVotar && (
                              <button
                                type="button"
                                className="ml-2 text-[#1455AC] font-bold hover:underline cursor-pointer disabled:opacity-50"
                                disabled={busyId === c.id}
                                onClick={() => votar(c, idx)}
                              >
                                Votar
                              </button>
                            )}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${escolhida ? 'bg-[#1455AC]' : 'bg-slate-400 dark:bg-slate-500'}`}
                            style={{ width: `${(votos / max) * 100}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <select
                    className={`${inputCls} w-auto`}
                    value={c.estado}
                    disabled={busyId === c.id}
                    onChange={(e) => mudarEstado(c, e.target.value as ProjectState)}
                    aria-label="Mudar estado"
                  >
                    {ESTADOS.map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </select>
                  {aApagar === c.id ? (
                    <>
                      <button
                        type="button"
                        className={btnDanger}
                        disabled={busyId === c.id}
                        onClick={() => apagar(c.id)}
                      >
                        Confirmar apagar
                      </button>
                      <button type="button" className={btnGhost} onClick={() => setAApagar(null)}>
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button type="button" className={btnGhost} onClick={() => setAApagar(c.id)}>
                      <Trash2 className="w-3.5 h-3.5" /> Apagar
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {modalAberto && (
        <Modal title="Nova consulta" onClose={() => setModalAberto(false)}>
          <form onSubmit={criar} className="space-y-3">
            <Field label="Pergunta">
              <input
                className={inputCls}
                value={formPergunta}
                maxLength={240}
                onChange={(e) => setFormPergunta(e.target.value)}
                placeholder="Ex.: Qual deve ser a prioridade do orçamento participativo?"
              />
            </Field>
            <Field label="Contexto (opcional)">
              <textarea
                className={inputCls}
                rows={2}
                maxLength={2000}
                value={formContexto}
                onChange={(e) => setFormContexto(e.target.value)}
              />
            </Field>
            <Field label="Opções (uma por linha, 2 a 8)">
              <textarea
                className={inputCls}
                rows={4}
                value={formOpcoes}
                onChange={(e) => setFormOpcoes(e.target.value)}
                placeholder={'Saúde\nEducação\nAmbiente'}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="País (opcional)">
                <select
                  className={inputCls}
                  value={formPais}
                  onChange={(e) => setFormPais(e.target.value)}
                >
                  <option value="">Global</option>
                  {paises.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Fecha em (opcional)">
                <input
                  className={inputCls}
                  type="date"
                  value={formFecha}
                  onChange={(e) => setFormFecha(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Estado inicial">
              <select
                className={inputCls}
                value={formEstado}
                onChange={(e) => setFormEstado(e.target.value as ProjectState)}
              >
                <option value="publicado">publicado</option>
                <option value="rascunho">rascunho</option>
              </select>
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={btnGhost} onClick={() => setModalAberto(false)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimary} disabled={saving}>
                {saving ? 'A criar…' : 'Criar consulta'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AdminPage>
  );
};
