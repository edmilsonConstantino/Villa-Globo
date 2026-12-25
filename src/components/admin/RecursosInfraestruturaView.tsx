import React, { useCallback, useEffect, useState } from 'react';
import { Database, HardDriveDownload, RefreshCw } from 'lucide-react';
import { api, type SystemInfo } from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  KpiCard,
  Loading,
  Notice,
  btnGhost,
  btnPrimary,
  erroMensagem,
  formatarBytes,
  formatarNumero,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

const formatarUptime = (segundos: number) => {
  const dias = Math.floor(segundos / 86400);
  const horas = Math.floor((segundos % 86400) / 3600);
  const min = Math.floor((segundos % 3600) / 60);
  if (dias > 0) return `${dias}d ${horas}h ${min}m`;
  if (horas > 0) return `${horas}h ${min}m`;
  return `${min}m`;
};

/** Recursos e infraestrutura: estado real do processo e da base de dados. */
export const RecursosInfraestruturaView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Recursos e Infraestrutura', onBreadcrumbChange, onNavigateToTab);

  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setInfo((await api.adminSystem()).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const criarBackup = async () => {
    setBackupBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.adminBackup();
      const nome = res.file.split(/[\\/]/).pop() ?? res.file;
      setNotice(`Cópia de segurança criada: ${nome}`);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBackupBusy(false);
    }
  };

  return (
    <AdminPage
      title="Recursos e Infraestrutura"
      subtitle="Estado real do servidor da API e da base de dados SQLite."
      actions={
        <>
          <button type="button" className={btnPrimary} onClick={criarBackup} disabled={backupBusy}>
            <HardDriveDownload className="w-3.5 h-3.5" />
            {backupBusy ? 'A criar cópia…' : 'Criar cópia de segurança'}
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

      {!info ? (
        <Loading />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <KpiCard label="Tempo ligado" value={formatarUptime(info.uptime_segundos)} hint="Processo da API" />
            <KpiCard
              label="Memória em uso"
              value={`${info.memoria_mb.rss} MB`}
              hint={`Heap: ${info.memoria_mb.heap_usado} / ${info.memoria_mb.heap_total} MB`}
            />
            <KpiCard
              label="Tamanho da base"
              value={formatarBytes(info.db_tamanho_bytes)}
              hint={`Schema v${info.schema_version}`}
              icon={<Database className="w-4 h-4" />}
            />
            <KpiCard label="Node.js" value={info.versao_node} hint="Versão do runtime" />
            <KpiCard
              label="Tabelas"
              value={formatarNumero(info.tabelas.length)}
              hint={`${formatarNumero(info.tabelas.reduce((s, t) => s + t.linhas, 0))} linhas no total`}
            />
          </div>

          <Card title="Base de dados">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 break-all">
              Ficheiro: <span className="font-mono">{info.db_caminho}</span>
            </p>
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left text-xs">
                <thead className="text-[10.5px] uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Tabela</th>
                    <th className="py-2 text-right">Linhas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {info.tabelas.map((t) => (
                    <tr key={t.nome}>
                      <td className="py-1.5 pr-3 font-mono text-slate-700 dark:text-slate-200">{t.nome}</td>
                      <td className="py-1.5 text-right text-slate-600 dark:text-slate-300">
                        {formatarNumero(t.linhas)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[10.5px] text-slate-400">
              As cópias de segurança ficam guardadas em <span className="font-mono">data/backups/</span> (mantém as 7 mais recentes).
            </p>
          </Card>
        </>
      )}
    </AdminPage>
  );
};
