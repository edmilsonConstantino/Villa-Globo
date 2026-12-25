import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  FileText,
  Flag,
  FolderKanban,
  Handshake,
  MessageSquareMore,
  RefreshCw,
  Send,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api, type AdminOverview } from '../../lib/api';
import {
  AdminPage,
  Card,
  ErrorBox,
  KpiCard,
  Loading,
  btnGhost,
  erroMensagem,
  formatarData,
  formatarNumero,
  useAdminBreadcrumb,
  type AdminViewProps,
} from './adminUi';

const TEMA_LABEL: Record<string, string> = {
  ambiente: 'Ambiente',
  educacao: 'Educação',
  cultura: 'Cultura',
  tecnologia: 'Tecnologia',
  saude: 'Saúde',
  direitos_humanos: 'Direitos Humanos',
  empreendedorismo: 'Empreendedorismo',
  outros: 'Outros',
};

const TIPO_RECENTE: Record<string, string> = {
  comunidade: 'Comunidade',
  projeto: 'Projeto',
  artigo: 'Artigo',
  evento: 'Evento',
  parceiro: 'Parceiro',
  utilizador: 'Utilizador',
};

/** Visão geral: KPIs e atividade lidos do banco. */
export const VisaoGeralView: React.FC<AdminViewProps> = ({
  onNavigateToTab,
  onBreadcrumbChange,
}) => {
  useAdminBreadcrumb('Visão Geral', onBreadcrumbChange, onNavigateToTab);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOverview((await api.adminOverview()).data);
    } catch (err) {
      setError(erroMensagem(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const k = overview?.kpis;

  return (
    <AdminPage
      title="Visão Geral da Plataforma"
      subtitle="Indicadores lidos em tempo real do banco de dados da VILA."
      actions={
        <button type="button" onClick={carregar} className={btnGhost} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      }
    >
      <ErrorBox message={error} />
      {!k ? (
        <Loading />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <KpiCard
              label="Utilizadores"
              value={formatarNumero(k.utilizadores)}
              hint="Contas criadas"
              icon={<Users className="w-4 h-4" />}
              onClick={() => onNavigateToTab('gestao-utilizadores')}
            />
            <KpiCard
              label="Comunidades publicadas"
              value={formatarNumero(k.comunidades_publicadas)}
              hint={`${k.comunidades_pendentes} pendentes · ${k.comunidades} no total`}
              icon={<Flag className="w-4 h-4" />}
              onClick={() => onNavigateToTab('gestao-utilizadores')}
            />
            <KpiCard
              label="Projetos publicados"
              value={formatarNumero(k.projetos_publicados)}
              hint={`${k.projetos_pendentes} pendentes · ${k.projetos} no total`}
              icon={<FolderKanban className="w-4 h-4" />}
              onClick={() => onNavigateToTab('projetos-iniciativas')}
            />
            <KpiCard
              label="Eventos futuros"
              value={formatarNumero(k.eventos_futuros)}
              hint={`${k.eventos} eventos no total`}
              icon={<Calendar className="w-4 h-4" />}
              onClick={() => onNavigateToTab('eventos-globais-admin')}
            />
            <KpiCard
              label="Artigos publicados"
              value={formatarNumero(k.artigos_publicados)}
              hint={`${k.artigos_pendentes} pendentes · ${k.artigos} no total`}
              icon={<FileText className="w-4 h-4" />}
            />
            <KpiCard
              label="Parceiros"
              value={formatarNumero(k.parceiros)}
              hint={`${k.aliancas} alianças com projetos`}
              icon={<Handshake className="w-4 h-4" />}
              onClick={() => onNavigateToTab('gestao-parceiros')}
            />
            <KpiCard
              label="Consultas públicas"
              value={formatarNumero(k.consultas)}
              hint={`${k.votos} votos registados`}
              icon={<MessageSquareMore className="w-4 h-4" />}
              onClick={() => onNavigateToTab('participacao-consultas')}
            />
            <KpiCard
              label="Medições de impacto"
              value={formatarNumero(k.medicoes)}
              hint={`Valor total: ${formatarNumero(k.valor_total)}`}
              icon={<Activity className="w-4 h-4" />}
              onClick={() => onNavigateToTab('impacto-global-plataforma')}
            />
            <KpiCard
              label="A aguardar moderação"
              value={formatarNumero(k.comunidades_pendentes + k.projetos_pendentes + k.artigos_pendentes)}
              hint="Comunidades, projetos e artigos"
              icon={<Send className="w-4 h-4" />}
              onClick={() => onNavigateToTab('painel-gestao')}
            />
            <KpiCard
              label="Valor de impacto"
              value={formatarNumero(k.valor_total)}
              hint="Soma das medições registadas"
              icon={<TrendingUp className="w-4 h-4" />}
              onClick={() => onNavigateToTab('impacto-global-plataforma')}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Conteúdo publicado por tema">
              <div className="space-y-3">
                {overview.por_tema.map((row) => {
                  const max = Math.max(
                    ...overview.por_tema.map((r) => Math.max(r.comunidades, r.projetos)),
                    1
                  );
                  return (
                    <div key={row.tema} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {TEMA_LABEL[row.tema] ?? row.tema}
                        </span>
                        <span className="text-slate-500">
                          {row.comunidades} comunidades · {row.projetos} projetos
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1455AC]"
                          style={{ width: `${(row.comunidades / max) * 100}%` }}
                        />
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${(row.projetos / max) * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-[10.5px] text-slate-400">
                Barra azul: comunidades publicadas. Barra verde: projetos publicados.
              </p>
            </Card>

            <Card title="Atividade recente">
              {overview.recentes.length === 0 ? (
                <p className="text-xs text-slate-400">Ainda não há atividade registada.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.recentes.map((item, idx) => (
                    <li key={`${item.tipo}-${idx}`} className="py-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {item.titulo}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {TIPO_RECENTE[item.tipo] ?? item.tipo}
                          {item.detalhe ? ` · ${item.detalhe.replace(/_/g, ' ')}` : ''}
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                        {formatarData(item.criado_em)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </AdminPage>
  );
};
