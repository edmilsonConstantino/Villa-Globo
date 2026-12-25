import React from 'react';
import { LifeBuoy } from 'lucide-react';
import { DemoUser } from '../data/demoUsers';
import { BreadcrumbItem } from './Topbar';
import { VisaoGeralView } from './admin/VisaoGeralView';
import { UtilizadoresComunidadesView } from './admin/UtilizadoresComunidadesView';
import { TerritoriosPaisesView } from './admin/TerritoriosPaisesView';
import { ProjetosIniciativasView } from './admin/ProjetosIniciativasView';
import { ParticipacaoConsultasView } from './admin/ParticipacaoConsultasView';
import { EventosGlobaisView } from './admin/EventosGlobaisView';
import { ParceirosColaboracoesView } from './admin/ParceirosColaboracoesView';
import { RecursosInfraestruturaView } from './admin/RecursosInfraestruturaView';
import { RelatoriosDadosView } from './admin/RelatoriosDadosView';
import { ConfiguracoesPlataformaView } from './admin/ConfiguracoesPlataformaView';
import { ModeracaoNotificacoesView } from './admin/ModeracaoNotificacoesView';
import { AdminPage, Card, btnPrimary } from './admin/adminUi';
import { MainImpactGlobalView } from './MainImpactGlobalView';

interface PainelGestaoPlaceholderViewProps {
  currentUser: DemoUser;
  currentSection?: string;
  onNavigateToTab: (tabId: string) => void;
  onBreadcrumbChange?: (items: BreadcrumbItem[]) => void;
  onOpenSupportModal?: () => void;
}

/**
 * Escolhe o ecrã do Painel de Gestão pela secção atual.
 * Cada ecrã lê e escreve os dados reais da API.
 */
export const PainelGestaoPlaceholderView: React.FC<PainelGestaoPlaceholderViewProps> = ({
  currentUser,
  currentSection = 'painel-gestao',
  onNavigateToTab,
  onBreadcrumbChange,
  onOpenSupportModal,
}) => {
  const props = { currentUser, onNavigateToTab, onBreadcrumbChange, onOpenSupportModal };

  if (currentSection === 'visao-geral') {
    return <VisaoGeralView {...props} />;
  }

  if (
    currentSection === 'gestao-utilizadores' ||
    currentSection === 'utilizadores-comunidades' ||
    currentSection === 'membros'
  ) {
    return <UtilizadoresComunidadesView {...props} />;
  }

  if (
    currentSection === 'territorios-paises' ||
    currentSection === 'gestao-territorios' ||
    currentSection === 'paises'
  ) {
    return <TerritoriosPaisesView {...props} />;
  }

  if (
    currentSection === 'projetos-iniciativas' ||
    currentSection === 'gestao-projetos' ||
    currentSection === 'projetos'
  ) {
    return <ProjetosIniciativasView {...props} />;
  }

  if (currentSection === 'participacao-consultas' || currentSection === 'gestao-consultas') {
    return <ParticipacaoConsultasView {...props} />;
  }

  if (
    currentSection === 'eventos-globais-admin' ||
    currentSection === 'gestao-eventos' ||
    currentSection === 'eventos-globais'
  ) {
    return <EventosGlobaisView {...props} />;
  }

  if (
    currentSection === 'gestao-parceiros' ||
    currentSection === 'parceiros-colaboracoes' ||
    currentSection === 'parceiros'
  ) {
    return <ParceirosColaboracoesView {...props} />;
  }

  if (
    currentSection === 'gestao-recursos' ||
    currentSection === 'recursos-infraestrutura' ||
    currentSection === 'recursos'
  ) {
    return <RecursosInfraestruturaView {...props} />;
  }

  if (
    currentSection === 'gestao-relatorios' ||
    currentSection === 'relatorios-dados' ||
    currentSection === 'relatorios'
  ) {
    return <RelatoriosDadosView {...props} />;
  }

  if (
    currentSection === 'configuracoes-plataforma' ||
    currentSection === 'gestao-configuracoes' ||
    currentSection === 'configuracoes'
  ) {
    return <ConfiguracoesPlataformaView {...props} />;
  }

  if (
    currentSection === 'impacto-global-plataforma' ||
    currentSection === 'gestao-impacto' ||
    currentSection === 'impacto-plataforma' ||
    currentSection === 'impacto' ||
    currentSection === 'impacto-global'
  ) {
    return (
      <MainImpactGlobalView
        onNavigateToTab={onNavigateToTab}
        onNavigateToCategory={onNavigateToTab}
      />
    );
  }

  if (currentSection === 'gestao-suporte' || currentSection === 'suporte') {
    return (
      <AdminPage
        title="Suporte e Atendimento da Plataforma"
        subtitle="Canal de assistência técnica para administradores e moderadores."
      >
        <Card>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Abre o formulário de suporte para pedir ajuda à equipa da VILA.
          </p>
          {onOpenSupportModal && (
            <button type="button" className={`${btnPrimary} mt-4`} onClick={onOpenSupportModal}>
              <LifeBuoy className="w-4 h-4" />
              Abrir Modal de Suporte
            </button>
          )}
        </Card>
      </AdminPage>
    );
  }

  // painel-gestao, gestao, admin e qualquer secção desconhecida
  return <ModeracaoNotificacoesView {...props} />;
};

export default PainelGestaoPlaceholderView;
