import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  Notice,
  btnPrimary,
  downloadCsv,
  erroMensagem,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

const RELATORIOS: { tipo: string; titulo: string; descricao: string }[] = [
  { tipo: 'territorios', titulo: 'Territórios', descricao: 'Países, regiões, população e códigos.' },
  { tipo: 'utilizadores', titulo: 'Utilizadores', descricao: 'Contas, papéis, país e data de registo.' },
  { tipo: 'comunidades', titulo: 'Comunidades', descricao: 'Tema, estado, país, criador e nº de membros.' },
  { tipo: 'projetos', titulo: 'Projetos', descricao: 'Tema, estado, progresso, orçamento e medições.' },
  { tipo: 'eventos', titulo: 'Eventos', descricao: 'Datas, local, link, território e inscritos.' },
  { tipo: 'noticias', titulo: 'Artigos', descricao: 'Título, tema, estado, autor e publicação.' },
  { tipo: 'parceiros', titulo: 'Parceiros', descricao: 'Nome, tipo, país, site e alianças.' },
  { tipo: 'aliancas', titulo: 'Alianças', descricao: 'Parceiro, projeto, tipo de aliança e estado.' },
  { tipo: 'consultas', titulo: 'Consultas', descricao: 'Pergunta, estado, datas e votos.' },
];

/** Relatórios com exportação CSV a partir dos dados do banco. */
export const RelatoriosDadosView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Relatórios e Dados', onBreadcrumbChange, onNavigateToTab);

  const [busyTipo, setBusyTipo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const exportar = async (tipo: string, titulo: string) => {
    setBusyTipo(tipo);
    setError(null);
    setNotice(null);
    try {
      const { data } = await api.adminReport(tipo);
      if (data.length === 0) {
        setNotice(`${titulo}: não há linhas para exportar.`);
        return;
      }
      downloadCsv(`${tipo}.csv`, data);
      setNotice(`${titulo}: ${data.length} linhas exportadas para ${tipo}.csv.`);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setBusyTipo(null);
    }
  };

  return (
    <AdminPage
      title="Relatórios e Dados"
      subtitle="Exporta os dados reais da plataforma em CSV (separado por ponto e vírgula)."
    >
      <ErrorBox message={error} />
      <Notice message={notice} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {RELATORIOS.map((r) => (
          <Card key={r.tipo} className="flex flex-col">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">{r.titulo}</h3>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1 flex-1">
              {r.descricao}
            </p>
            <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                className={btnPrimary}
                disabled={busyTipo !== null}
                onClick={() => exportar(r.tipo, r.titulo)}
              >
                <Download className="w-3.5 h-3.5" />
                {busyTipo === r.tipo ? 'A exportar…' : 'Descarregar CSV'}
              </button>
            </div>
          </Card>
        ))}
      </div>
    </AdminPage>
  );
};
