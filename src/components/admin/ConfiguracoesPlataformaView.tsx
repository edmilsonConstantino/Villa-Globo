import React, { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api, type PlatformSettings } from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  Field,
  Loading,
  Notice,
  btnPrimary,
  erroMensagem,
  inputCls,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

/** Configurações da plataforma guardadas na tabela setting. */
export const ConfiguracoesPlataformaView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Configurações da Plataforma', onBreadcrumbChange, onNavigateToTab);

  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSettings((await api.adminSettings()).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const alterar = (campo: keyof PlatformSettings, valor: string) => {
    setSettings((prev) => (prev ? { ...prev, [campo]: valor } : prev));
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { data } = await api.updateAdminSettings(settings);
      setSettings(data);
      setNotice('Configurações guardadas.');
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title="Configurações da Plataforma"
      subtitle="Nome, contacto e regras de registo e de aprovação de comunidades."
    >
      <ErrorBox message={error} />
      <Notice message={notice} />

      {!settings ? (
        <Loading />
      ) : (
        <form onSubmit={guardar} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Identidade e contacto">
            <div className="space-y-3">
              <Field label="Nome da plataforma">
                <input
                  className={inputCls}
                  value={settings.nome_plataforma}
                  maxLength={120}
                  onChange={(e) => alterar('nome_plataforma', e.target.value)}
                />
              </Field>
              <Field label="Email de suporte">
                <input
                  className={inputCls}
                  type="email"
                  value={settings.email_suporte}
                  maxLength={160}
                  onChange={(e) => alterar('email_suporte', e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card title="Regras de acesso e moderação">
            <div className="space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={settings.permitir_registo === '1'}
                  onChange={(e) => alterar('permitir_registo', e.target.checked ? '1' : '0')}
                />
                <span>
                  <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Permitir criação de contas
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Se desligado, o registo em /registar responde com erro.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={settings.exigir_aprovacao_comunidades === '1'}
                  onChange={(e) =>
                    alterar('exigir_aprovacao_comunidades', e.target.checked ? '1' : '0')
                  }
                />
                <span>
                  <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Exigir aprovação para novas comunidades
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Se desligado, as comunidades novas ficam publicadas logo.
                  </span>
                </span>
              </label>
              <div className="pt-2 flex items-center gap-2">
                <button type="submit" className={btnPrimary} disabled={saving}>
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'A guardar…' : 'Guardar configurações'}
                </button>
                <button
                  type="button"
                  className="text-[11px] text-slate-500 hover:underline cursor-pointer"
                  onClick={carregar}
                >
                  Recarregar
                </button>
              </div>
            </div>
          </Card>
        </form>
      )}
    </AdminPage>
  );
};
