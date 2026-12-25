import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AppLayout } from './components/AppLayout';
import { AdminLayout } from './components/AdminLayout';
import { Sidebar } from './components/Sidebar';
import { Topbar, BreadcrumbItem } from './components/Topbar';
import { MapHeroSection } from './components/MapHeroSection';
import { FeaturedCountriesSection } from './components/FeaturedCountriesSection';
import { ExploreWorldView } from './components/ExploreWorldView';
import { GlobalNewsView } from './components/GlobalNewsView';
import { GlobalEventsView } from './components/GlobalEventsView';
import { GlobalCommunityView } from './components/GlobalCommunityView';
import { GlobalImpactView } from './components/GlobalImpactView';
import { AboutVilaView } from './components/AboutVilaView';
import { SettingsView } from './components/SettingsView';
import { VilaAiView } from './components/VilaAiView';
import { GlobalPartnersView } from './components/GlobalPartnersView';
import { PerfilVilaView } from './components/perfil-vila/PerfilVilaView';
import { PainelGestaoPlaceholderView } from './components/PainelGestaoPlaceholderView';
import { AdminRestrictedAccessView } from './components/AdminRestrictedAccessView';
import { DemoUser } from './data/demoUsers';
import { CountryDetailModal } from './components/CountryDetailModal';
import { VideoModal } from './components/VideoModal';
import { SearchCommandModal } from './components/SearchCommandModal';
import { VilaAiChatModal } from './components/VilaAiChatModal';
import { ImpactModal } from './components/ImpactModal';
import { SupportModal } from './components/SupportModal';
import { ConsultasPublicasView } from './components/ConsultasPublicasView';
import { CountryData } from './types';
import { useCountryList } from './lib/countryList';
import { LoginPage } from './pages/LoginPage';
import { api, AuthUser, PAPEL_LABEL } from './lib/api';
import {
  BREADCRUMB_TABS,
  COMMUNITY_TABS,
  IMPACT_TABS,
  isPlataformaTab,
  pathForTab,
  resolveRoute,
} from './router/routes';
import {
  Globe2,
  Calendar,
  Users,
  Sparkles,
  TrendingUp,
  HeartHandshake,
  Info,
  Settings,
  ArrowRight,
  CheckCircle2,
  Filter,
  Flame,
} from 'lucide-react';

// Router: uma só tabela de rotas em src/router/routes.ts
// (endereços reais + apelidos antigos, para os links antigos não quebrarem)

/** Converte a conta real da API no perfil que o layout espera. */
const demoUserFromAuth = (user: AuthUser): DemoUser => ({
  id: user.id,
  name: user.nome,
  role:
    user.papel === 'gestor'
      ? 'admin_global'
      : user.papel === 'moderador_comunidade'
      ? 'moderador'
      : 'cidadao',
  roleLabel: PAPEL_LABEL[user.papel],
  scope: 'Rede VILA',
  avatarUrl: user.avatar_url ?? '',
  email: user.email,
  location: 'Portugal',
  headline: `${PAPEL_LABEL[user.papel]} na VILA`,
  isAdmin: user.papel === 'gestor',
  isModerator: user.papel === 'moderador_comunidade',
  badgeLabel: PAPEL_LABEL[user.papel],
});

const getInitialTab = (): string => {
  if (typeof window === 'undefined') return 'inicio';
  const params = new URLSearchParams(window.location.search);
  const target = params.get('tab') || window.location.hash || window.location.pathname;
  return resolveRoute(target);
};

export default function App() {
  const [currentTab, setCurrentTab] = useState(getInitialTab);
  // null = sem sessão. O site público funciona na mesma.
  const [currentUser, setCurrentUser] = useState<DemoUser | null>(null);
  const countryList = useCountryList();
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);
  // Portugal por omissão, quando a API chegar.
  useEffect(() => {
    if (!selectedCountry && countryList && countryList.length > 0) {
      const pt = countryList.find((c) => c.code === 'PT') ?? countryList[0];
      setSelectedCountry(pt);
    }
  }, [countryList, selectedCountry]);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [breadcrumb, setBreadcrumb] = useState<BreadcrumbItem[]>([]);

  const handleBreadcrumbChange = useCallback((items: BreadcrumbItem[]) => {
    setBreadcrumb((prev) => {
      if (
        prev.length === items.length &&
        prev.every((item, idx) => item.label === items[idx]?.label)
      ) {
        return prev;
      }
      return items;
    });
  }, []);

  // Modals state
  const [isCountryModalOpen, setIsCountryModalOpen] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isImpactModalOpen, setIsImpactModalOpen] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);

  // Mantém referência síncrona do utilizador atual para os listeners de rota
  const currentUserRef = useRef(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Se o utilizador atual não for admin, garante que o modal de suporte operacional da plataforma é fechado
  useEffect(() => {
    if (!currentUser?.isAdmin && isSupportModalOpen) {
      setIsSupportModalOpen(false);
    }
  }, [currentUser?.isAdmin, isSupportModalOpen]);

  // Limpa o breadcrumb do Topbar ao sair das áreas que o alimentam via onBreadcrumbChange
  useEffect(() => {
    if (!BREADCRUMB_TABS.includes(currentTab) && !isPlataformaTab(currentTab)) {
      setBreadcrumb((prev) => (prev.length === 0 ? prev : []));
    }
  }, [currentTab]);

  const handleNavigateToTab = useCallback((tabId: string) => {
    setCurrentTab(tabId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  /** Muda de página e deixa o endereço certo no browser. */
  const navigate = useCallback((tab: string) => {
    setCurrentTab(tab);
    window.history.pushState({ tab }, '', pathForTab(tab));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBackToHome = useCallback(() => {
    setCurrentTab('inicio');
    window.history.pushState({ tab: 'inicio' }, '', pathForTab('inicio'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Router: o endereço manda. Hash, ?tab= e pathname passam todos por resolveRoute().
  useEffect(() => {
    const handleSyncRoute = () => {
      const params = new URLSearchParams(window.location.search);
      const target = params.get('tab') || window.location.hash || window.location.pathname;
      const tab = resolveRoute(target);
      setCurrentTab(tab);
      // Suporte da plataforma só abre automaticamente via URL se for perfil administrador
      if (tab === 'gestao-suporte' && currentUserRef.current?.isAdmin) {
        setIsSupportModalOpen(true);
      }
    };

    handleSyncRoute();
    window.addEventListener('hashchange', handleSyncRoute);
    window.addEventListener('popstate', handleSyncRoute);
    return () => {
      window.removeEventListener('hashchange', handleSyncRoute);
      window.removeEventListener('popstate', handleSyncRoute);
    };
  }, []);

  // Global keyboard shortcut for search (⌘K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Mantém o endereço do browser igual à rota atual (substitui, não acrescenta histórico)
  useEffect(() => {
    const target = pathForTab(currentTab);
    if (window.location.pathname !== target || window.location.search || window.location.hash) {
      window.history.replaceState({ tab: currentTab }, '', target);
    }
  }, [currentTab]);

  const handleSelectCountry = (country: CountryData) => {
    setSelectedCountry(country);
  };

  const handleExploreCountry = (country: CountryData) => {
    setSelectedCountry(country);
    setIsCountryModalOpen(true);
  };

  const handleOpenAuth = (mode: 'login' | 'register') => {
    // A entrada é uma página própria; o site público não é fechado.
    navigate(mode === 'login' ? 'entrar' : 'registar');
  };

  // Sessão existente ao abrir o site
  useEffect(() => {
    api
      .me()
      .then(({ user }) => {
        if (user) setCurrentUser(demoUserFromAuth(user));
      })
      .catch(() => {
        /* API em baixo: o site público continua a funcionar */
      });
  }, []);

  // Se estiver em rota da Plataforma e o perfil for administrador, usa o AdminLayout com AdminSidebar
  // Página de entrada: ecrã inteiro, fora do layout público
  if (currentTab === 'entrar' || currentTab === 'registar') {
    return (
      <LoginPage
        mode={currentTab === 'registar' ? 'register' : 'login'}
        onBack={() => navigate('inicio')}
        onSwitchMode={(mode) => navigate(mode === 'register' ? 'registar' : 'entrar')}
        onAuthenticated={(user) => {
          setCurrentUser(demoUserFromAuth(user));
          navigate(user.papel === 'gestor' ? 'painel-gestao' : 'inicio');
        }}
      />
    );
  }

  const isPlatformAdmin = isPlataformaTab(currentTab) && !!currentUser?.isAdmin;
  const LayoutComponent = isPlatformAdmin ? AdminLayout : AppLayout;

  return (
    <>
      <LayoutComponent
        currentTab={currentTab}
        currentUser={currentUser ?? undefined}
        onSelectTab={(tabId) => {
          if (tabId === 'ia') {
            setIsAiModalOpen(true);
            return;
          }
          setCurrentTab(tabId);
          window.history.pushState({ tab: tabId }, '', pathForTab(tabId));
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAuth={handleOpenAuth}
        onOpenImpactModal={() => setIsImpactModalOpen(true)}
        onOpenSupportModal={() => {
          if (currentUser?.isAdmin) {
            setIsSupportModalOpen(true);
          }
        }}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onCloseMobileSidebar={() => setIsMobileSidebarOpen(false)}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        onOpenSearchModal={() => setIsSearchModalOpen(true)}
        isLoggedIn={currentUser !== null}
        onLogout={() => {
          api.logout().catch(() => {
            /* a sessão local é limpa de qualquer forma */
          });
          setCurrentUser(null);
          navigate('inicio');
        }}
        searchPlaceholder={
          isPlatformAdmin
            ? 'Pesquisar na plataforma...'
            : COMMUNITY_TABS.includes(currentTab)
            ? 'Pesquisar pessoas, comunidades, temas, organizações...'
            : IMPACT_TABS.includes(currentTab)
            ? 'Pesquisar iniciativas, temas, organizações...'
            : currentTab === 'eventos'
            ? 'Pesquisar eventos, temas, locais, organizações...'
            : currentTab === 'noticias' || currentTab === 'movimento'
            ? 'Pesquisar temas, países, pessoas, organizações...'
            : 'Pesquisar países, regiões, cidades, projetos, comunidades...'
        }
        breadcrumb={breadcrumb}
        showTopbar={
          currentTab === 'inicio' ||
          currentTab === 'noticias' ||
          currentTab === 'movimento' ||
          currentTab === 'eventos' ||
          currentTab === 'consultas' ||
          currentTab === 'parceiros' ||
          currentTab === 'parceiros-globais' ||
          isPlataformaTab(currentTab) ||
          COMMUNITY_TABS.includes(currentTab) ||
          IMPACT_TABS.includes(currentTab)
        }
      >
        {currentTab === 'inicio' ? (
          <div className="px-3.5 sm:px-5 lg:px-6 pt-1 pb-10 flex flex-col gap-6 lg:gap-8 max-w-[1600px] mx-auto">
            {/* Hero Section with Interactive Vector World Map */}
            <MapHeroSection
              selectedCountry={selectedCountry}
              onSelectCountry={handleSelectCountry}
              onExploreWorld={() => {
                setCurrentTab('explorar');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onWatchTour={() => setIsVideoModalOpen(true)}
              onExploreCountry={handleExploreCountry}
            />

            {/* Featured Countries Section Carousel */}
            <FeaturedCountriesSection
              selectedCountry={selectedCountry}
              onSelectCountry={handleSelectCountry}
              onExploreCountry={handleExploreCountry}
              onViewAllCountries={() => {
                setCurrentTab('explorar');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAiAssistant={() => setIsAiModalOpen(true)}
            />
          </div>
        ) : currentTab === 'explorar' ? (
          <div className="px-3.5 sm:px-5 lg:px-6 pt-4 sm:pt-6 pb-10 flex flex-col gap-6 lg:gap-8 max-w-[1600px] mx-auto">
            {/* Explorar o Mundo View with 3 Columns and Map */}
            <ExploreWorldView
              selectedCountry={selectedCountry}
              onSelectCountry={handleSelectCountry}
              onExploreCountry={handleExploreCountry}
              onBackToHome={() => {
                setCurrentTab('inicio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAiAssistant={() => setIsAiModalOpen(true)}
              onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
            />
          </div>
        ) : (currentTab === 'noticias' || currentTab === 'movimento' || currentTab === 'mundo-em-movimento') ? (
          /* Notícias Globais / Mundo em Movimento View */
          <GlobalNewsView
            onOpenAuth={handleOpenAuth}
            onOpenAiAssistant={() => setIsAiModalOpen(true)}
            onExploreMap={() => {
              setCurrentTab('explorar');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : currentTab === 'eventos' ? (
          /* Eventos Globais View */
          <GlobalEventsView
            onOpenAuth={handleOpenAuth}
            onOpenAiAssistant={() => setIsAiModalOpen(true)}
            onExploreMap={() => {
              setCurrentTab('explorar');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : currentTab === 'consultas' ? (
          /* Consultas Públicas: os cidadãos vêem e votam */
          <ConsultasPublicasView currentUser={currentUser} onOpenAuth={handleOpenAuth} />
        ) : COMMUNITY_TABS.includes(currentTab) ? (
          /* Comunidade Global (Página Oficial, Categorias e Criar Comunidade UI CRIAR COMUNIDADE.png) */
          <GlobalCommunityView
            initialSubView={
              currentTab === 'mais'
                ? 'mais'
                : currentTab === 'explorar-comunidade'
                ? 'explorar'
                : currentTab === 'ambiente'
                ? 'ambiente'
                : currentTab === 'educacao'
                ? 'educacao'
                : currentTab === 'direitos-humanos'
                ? 'direitos-humanos'
                : currentTab === 'cultura'
                ? 'cultura'
                : currentTab === 'saude'
                ? 'saude'
                : currentTab === 'tecnologia'
                ? 'tecnologia'
                : currentTab === 'criar-comunidade'
                ? 'criar-comunidade'
                : 'official'
            }
            onOpenAiAssistant={() => setIsAiModalOpen(true)}
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
            onOpenAuth={handleOpenAuth}
            onNavigateToTab={(tabId) => {
              setCurrentTab(tabId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onExploreMap={() => {
              setCurrentTab('explorar');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onExploreWorld={() => {
              setCurrentTab('explorar');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenCreateCommunityModal={() => {
              handleNavigateToTab('criar-comunidade');
            }}
            canModerate={!!(currentUser?.isModerator || currentUser?.isAdmin)}
            onBreadcrumbChange={handleBreadcrumbChange}
          />
        ) : IMPACT_TABS.includes(currentTab) ? (
          /* Impacto Global (UI IMPACTO GLOBAL.png) / Ambiente / Saúde / Tecnologia / Empreendedorismo */
          <GlobalImpactView
            initialSubView={
              currentTab === 'direitos-humanos' ? 'direitos-humanos' :
              currentTab === 'empreendedorismo' ? 'empreendedorismo' :
              currentTab === 'tecnologia' ? 'tecnologia' :
              currentTab === 'saude' ? 'saude' :
              currentTab === 'ambiente' ? 'ambiente' :
              currentTab === 'impacto-cultura' || currentTab === 'cultura-impacto' ? 'cultura' :
              'todas'
            }
            onOpenAiAssistant={() => setIsAiModalOpen(true)}
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
            onOpenAuth={handleOpenAuth}
            onNavigateToTab={handleNavigateToTab}
            onNavigateToCategory={(cat) => {
              if (cat === 'mais' || cat === 'mais-categorias') {
                setCurrentTab('mais');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              } else {
                handleNavigateToTab(cat);
              }
            }}
            onExploreWorld={() => {
              setCurrentTab('explorar');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onExploreCommunity={() => {
              setCurrentTab('comunidade');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBreadcrumbChange={handleBreadcrumbChange}
          />
        ) : currentTab === 'ia' ? (
          /* VILA AI Copiloto & Inteligência Coletiva Global */
          <VilaAiView
            onNavigateToTab={handleNavigateToTab}
            onOpenAuth={handleOpenAuth}
            onBreadcrumbChange={handleBreadcrumbChange}
          />
        ) : (currentTab === 'parceiros' || currentTab === 'parceiros-globais') ? (
          /* Parceiros Globais (Alianças, Mapa Mundial, Projetos Co-financiados) */
          <GlobalPartnersView
            onNavigateToTab={handleNavigateToTab}
            onOpenAuth={handleOpenAuth}
            onOpenAiAssistant={() => setIsAiModalOpen(true)}
            onBreadcrumbChange={handleBreadcrumbChange}
          />
        ) : isPlataformaTab(currentTab) ? (
          /* Centralized Guard: Painel de Gestão da Plataforma (Área de Governança & Administração) */
          currentUser && currentUser.isAdmin ? (
            <PainelGestaoPlaceholderView
              currentUser={currentUser}
              currentSection={currentTab}
              onNavigateToTab={navigate}
              onBreadcrumbChange={handleBreadcrumbChange}
              onOpenSupportModal={() => setIsSupportModalOpen(true)}
            />
          ) : (
            <AdminRestrictedAccessView
              currentUser={currentUser}
              attemptedRoute={currentTab}
              onBackToHome={handleBackToHome}
              onNavigateToTab={handleNavigateToTab}
              onLogin={() => navigate('entrar')}
              onBreadcrumbChange={handleBreadcrumbChange}
            />
          )
        ) : (
          currentTab === 'perfil-vila' ||
          currentTab === 'perfil' ||
          currentTab === 'meu-perfil' ||
          currentTab === 'territorios' ||
          currentTab === 'os-meus-territorios' ||
          currentTab === 'meus-territorios' ||
          currentTab === 'identidade' ||
          currentTab === 'identidade-vila' ||
          currentTab === 'interesses' ||
          currentTab.startsWith('interesses-')
        ) ? (
          /* Perfil VILA (Persona Cidadã Ativa) */
          <PerfilVilaView
            initialTab={
              (currentTab === 'territorios' || currentTab === 'os-meus-territorios' || currentTab === 'meus-territorios')
                ? 'territorios'
                : (currentTab === 'identidade' || currentTab === 'identidade-vila')
                ? 'identidade'
                : currentTab === 'interesses' || currentTab === 'interesses-geral'
                ? 'interesses-geral'
                : currentTab === 'interesses-temas'
                ? 'interesses-temas'
                : currentTab === 'interesses-causas'
                ? 'interesses-causas'
                : currentTab === 'interesses-comunidades'
                ? 'interesses-comunidades'
                : currentTab === 'interesses-oportunidades'
                ? 'interesses-oportunidades'
                : 'perfil'
            }
            currentUser={currentUser ?? undefined}
            onNavigateToTab={handleNavigateToTab}
            onOpenAuth={handleOpenAuth}
            onOpenAiAssistant={() => setIsAiModalOpen(true)}
            onBreadcrumbChange={handleBreadcrumbChange}
          />
        ) : (currentTab === 'sobre' || currentTab === 'sobre-a-vila') ? (
          /* Sobre a VILA: página própria e independente (fiel à referência UI VILA SOBRE.png), separada de Definições */
          <AboutVilaView
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
            onNavigateToTab={(tabId) => {
              setCurrentTab(tabId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAiAssistant={() => setIsAiModalOpen(true)}
            onOpenAuth={handleOpenAuth}
          />
        ) : (currentTab === 'definicoes' || currentTab === 'preferencias' || currentTab === 'settings' || currentTab === 'configuracoes' || currentTab === 'privacidade' || currentTab === 'seguranca') ? (
          /* Definições / Preferências Master Section matching PERFIL.png and 7 Tabs Specification */
          <SettingsView
            initialTab="perfil"
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
            onNavigateToTab={(tabId) => {
              setCurrentTab(tabId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAiAssistant={() => setIsAiModalOpen(true)}
            onOpenAuth={handleOpenAuth}
          />
        ) : (
          /* Subview Render for Other Sidebar Tabs */
          <div className="px-3.5 sm:px-5 lg:px-6 pt-4 sm:pt-6 pb-10 max-w-[1600px] mx-auto space-y-6 animate-in fade-in duration-200 overflow-y-auto pr-1">
            {/* Back to Home Breadcrumb */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div>
                <h1 className="text-2xl font-semibold text-slate-900 font-sans capitalize">
                  {currentTab === 'comunidade' && 'Comunidade Global'}
                  {currentTab === 'indicadores' && 'Indicadores Globais'}
                  {currentTab === 'ia' && 'VILA AI'}
                  {currentTab === 'impacto' && 'Impacto Global'}
                  {currentTab === 'parceiros' && 'Parceiros'}
                  {currentTab === 'sobre' && 'Sobre a VILA'}
                  {currentTab === 'definicoes' && 'Definições da Plataforma'}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Painel de gestão e monitorização contínua do ecossistema VILA.
                </p>
              </div>

              <button
                onClick={() => setCurrentTab('inicio')}
                className="px-3.5 py-1.5 text-xs font-semibold text-[#1455AC] bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors shadow-2xs cursor-pointer"
              >
                ← Voltar ao Início
              </button>
            </div>

            {currentTab === 'ia' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-xl mx-auto space-y-4 shadow-xs">
                <div className="w-14 h-14 rounded-2xl bg-[#1455AC] mx-auto flex items-center justify-center shadow-md text-white">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 font-sans">
                  VILA AI Assistant
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Converse com a nossa inteligência coletiva para encontrar oportunidades de voluntariado, parceiros de projetos e financiamento de impacto.
                </p>
                <button
                  onClick={() => setIsAiModalOpen(true)}
                  className="px-6 py-2.5 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] text-white font-semibold text-xs shadow-xs hover:shadow-sm transition-all cursor-pointer"
                >
                  Iniciar Conversa com VILA AI
                </button>
              </div>
            )}

            {['comunidade', 'impacto', 'parceiros', 'sobre'].includes(
              currentTab
            ) &&
              currentTab !== 'ia' &&
              currentTab !== 'explorar' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#1455AC]/10 text-[#1455AC] flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Módulo Sincronizado</h3>
                      <p className="text-xs text-slate-500">
                        Todos os dados desta secção são atualizados em tempo real pelos servidores da VILA.
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-xs text-slate-600">
                      Pretende aceder ao relatório completo e interativo de impacto global?
                    </span>
                    <button
                      onClick={() => setIsImpactModalOpen(true)}
                      className="px-4 py-2 bg-[#1455AC] hover:bg-[#0F448A] text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      Abrir Relatório
                    </button>
                  </div>
                </div>
              )}
          </div>
        )}
      </LayoutComponent>

      {/* 3. Interactive Modals */}
      <CountryDetailModal
        country={selectedCountry}
        onClose={() => setIsCountryModalOpen(false)}
        isOpen={isCountryModalOpen}
        onOpenAuth={handleOpenAuth}
      />

      <VideoModal
        isOpen={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
      />

      <SearchCommandModal
        isOpen={isSearchModalOpen}
        placeholder={
          currentTab === 'noticias'
            ? 'Pesquisar temas, países, pessoas, organizações...'
            : currentTab === 'eventos'
            ? 'Pesquisar eventos, temas, locais, organizações...'
            : 'Pesquisar países, regiões, projetos ou iniciativas...'
        }
        onClose={() => setIsSearchModalOpen(false)}
        onSelectCountry={(country) => {
          setSelectedCountry(country);
          setIsCountryModalOpen(true);
        }}
      />

      <VilaAiChatModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
      />

      <ImpactModal
        isOpen={isImpactModalOpen}
        onClose={() => setIsImpactModalOpen(false)}
      />

      <SupportModal
        isOpen={isSupportModalOpen}
        onClose={() => setIsSupportModalOpen(false)}
        currentUser={currentUser ?? undefined}
      />
    </>
  );
}
