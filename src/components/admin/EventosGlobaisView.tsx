import React, { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import {
  api,
  type EventItem,
  type EventSignup,
  type ProjectState,
  type TerritoryRow,
} from '../../lib/api';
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

const MODALIDADE_LABEL: Record<string, string> = {
  online: 'Online',
  presencial: 'Presencial',
  hibrido: 'Híbrido',
};

/** Eventos globais: CRUD, estado e lista de inscritos. */
export const EventosGlobaisView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Eventos Globais', onBreadcrumbChange, onNavigateToTab);

  const [estado, setEstado] = useState<ProjectState>('publicado');
  const [eventos, setEventos] = useState<EventItem[]>([]);
  const [paises, setPaises] = useState<TerritoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [aApagar, setAApagar] = useState<string | null>(null);

  const [inscritosDe, setInscritosDe] = useState<EventItem | null>(null);
  const [inscritos, setInscritos] = useState<EventSignup[]>([]);
  const [inscritosLoading, setInscritosLoading] = useState(false);

  const [modalAberto, setModalAberto] = useState(false);
  const [formTitulo, setFormTitulo] = useState('');
  const [formDescricao, setFormDescricao] = useState('');
  const [formComeca, setFormComeca] = useState('');
  const [formTermina, setFormTermina] = useState('');
  const [formLocal, setFormLocal] = useState('');
  const [formOnline, setFormOnline] = useState('');
  const [formLotacao, setFormLotacao] = useState('');
  const [formPais, setFormPais] = useState('');
  const [formEstado, setFormEstado] = useState<ProjectState>('publicado');
  const [saving, setSaving] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEventos((await api.events({ estado })).data);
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
    setFormTitulo('');
    setFormDescricao('');
    setFormComeca('');
    setFormTermina('');
    setFormLocal('');
    setFormOnline('');
    setFormLotacao('');
    setFormPais('');
    setFormEstado('publicado');
    setError(null);
    setNotice(null);
    setModalAberto(true);
  };

  const criar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formTitulo.trim().length < 2 || !formComeca) {
      setError('Escreve o título e a data de início.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const pais = paises.find((p) => p.id === formPais);
      await api.createEvent({
        titulo: formTitulo.trim(),
        descricao: formDescricao.trim() || undefined,
        comeca_em: formComeca.replace('T', ' '),
        termina_em: formTermina ? formTermina.replace('T', ' ') : undefined,
        local: formLocal.trim() || undefined,
        online_url: formOnline.trim() || undefined,
        lotacao: formLotacao.trim() === '' ? undefined : Number(formLotacao),
        pais_id: pais?.id,
        estado: formEstado,
      });
      setModalAberto(false);
      setNotice('Evento criado.');
      if (formEstado !== estado) setEstado(formEstado);
      else await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setSaving(false);
    }
  };

  const mudarEstado = async (evento: EventItem, novo: ProjectState) => {
    setBusyId(evento.id);
    setError(null);
    setNotice(null);
    try {
      await api.updateEvent(evento.id, { estado: novo });
      setNotice('Estado do evento atualizado.');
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
      await api.deleteEvent(id);
      setAApagar(null);
      setNotice('Evento apagado.');
      await carregar();
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyId(null);
    }
  };

  const abrirInscritos = async (evento: EventItem) => {
    setInscritosDe(evento);
    setInscritos([]);
    setInscritosLoading(true);
    try {
      setInscritos((await api.eventSignups(evento.id)).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setInscritosLoading(false);
    }
  };

  return (
    <AdminPage
      title="Eventos Globais"
      subtitle="Cria eventos, muda o estado e vê quem se inscreveu."
      actions={
        <>
          <button type="button" className={btnPrimary} onClick={abrirModal}>
            <Plus className="w-3.5 h-3.5" /> Criar evento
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

      <Card title={`Eventos (${eventos.length})`}>
        {loading ? (
          <Loading />
        ) : eventos.length === 0 ? (
          <p className="text-xs text-slate-400">Sem eventos neste estado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Evento</th>
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 pr-3">Formato</th>
                  <th className="py-2 pr-3">Território / Local</th>
                  <th className="py-2 pr-3">Inscritos</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {eventos.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2 pr-3">
                      <p className="font-bold text-slate-800 dark:text-slate-100">{ev.titulo}</p>
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatarData(ev.comeca_em)}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {MODALIDADE_LABEL[ev.modalidade] ?? ev.modalidade}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      <p>{ev.territorio_nome ?? '—'}</p>
                      <p className="text-[10.5px] text-slate-400">{ev.local ?? ev.online_url ?? ''}</p>
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {ev.inscritos}
                      {ev.lotacao !== null ? ` / ${ev.lotacao}` : ''}
                    </td>
                    <td className="py-2 pr-3">
                      <EstadoBadge estado={ev.estado} />
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          className={btnGhost}
                          onClick={() => abrirInscritos(ev)}
                        >
                          <Users className="w-3.5 h-3.5" /> Inscritos
                        </button>
                        <select
                          className={`${inputCls} w-auto`}
                          value={ev.estado}
                          disabled={busyId === ev.id}
                          onChange={(e) => mudarEstado(ev, e.target.value as ProjectState)}
                          aria-label="Mudar estado"
                        >
                          {ESTADOS.map((e) => (
                            <option key={e} value={e}>
                              {e}
                            </option>
                          ))}
                        </select>
                        {aApagar === ev.id ? (
                          <>
                            <button
                              type="button"
                              className={btnDanger}
                              disabled={busyId === ev.id}
                              onClick={() => apagar(ev.id)}
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              className={btnGhost}
                              onClick={() => setAApagar(null)}
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className={btnGhost}
                            onClick={() => setAApagar(ev.id)}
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

      {modalAberto && (
        <Modal title="Criar evento" onClose={() => setModalAberto(false)}>
          <form onSubmit={criar} className="space-y-3">
            <Field label="Título">
              <input
                className={inputCls}
                value={formTitulo}
                maxLength={160}
                onChange={(e) => setFormTitulo(e.target.value)}
              />
            </Field>
            <Field label="Descrição (opcional)">
              <textarea
                className={inputCls}
                rows={2}
                maxLength={5000}
                value={formDescricao}
                onChange={(e) => setFormDescricao(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Começa em">
                <input
                  className={inputCls}
                  type="datetime-local"
                  value={formComeca}
                  onChange={(e) => setFormComeca(e.target.value)}
                />
              </Field>
              <Field label="Termina em (opcional)">
                <input
                  className={inputCls}
                  type="datetime-local"
                  value={formTermina}
                  onChange={(e) => setFormTermina(e.target.value)}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Local (presencial)">
                <input
                  className={inputCls}
                  value={formLocal}
                  maxLength={200}
                  onChange={(e) => setFormLocal(e.target.value)}
                />
              </Field>
              <Field label="Link online">
                <input
                  className={inputCls}
                  value={formOnline}
                  maxLength={400}
                  onChange={(e) => setFormOnline(e.target.value)}
                />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Lotação">
                <input
                  className={inputCls}
                  type="number"
                  min={0}
                  value={formLotacao}
                  onChange={(e) => setFormLotacao(e.target.value)}
                />
              </Field>
              <Field label="País">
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
              <Field label="Estado">
                <select
                  className={inputCls}
                  value={formEstado}
                  onChange={(e) => setFormEstado(e.target.value as ProjectState)}
                >
                  <option value="publicado">publicado</option>
                  <option value="rascunho">rascunho</option>
                </select>
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={btnGhost} onClick={() => setModalAberto(false)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimary} disabled={saving}>
                {saving ? 'A criar…' : 'Criar evento'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {inscritosDe && (
        <Modal title={`Inscritos · ${inscritosDe.titulo}`} onClose={() => setInscritosDe(null)}>
          {inscritosLoading ? (
            <Loading />
          ) : inscritos.length === 0 ? (
            <p className="text-xs text-slate-400">Ainda não há inscrições.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {inscritos.map((i) => (
                <li key={i.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 dark:text-slate-100">{i.perfil_nome}</p>
                    <p className="text-[10.5px] text-slate-400">{i.perfil_email}</p>
                  </div>
                  <EstadoBadge estado={i.estado} />
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </AdminPage>
  );
};
