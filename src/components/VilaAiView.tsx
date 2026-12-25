import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  User,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  Compass,
  Globe,
  Leaf,
  MapPin,
  Search,
  LogIn,
} from 'lucide-react';
import { BreadcrumbItem } from './Topbar';
import { api, ApiError, TEMA_LABEL, type AiSource } from '../lib/api';

export interface VilaAiViewProps {
  onNavigateToTab?: (tabId: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onBreadcrumbChange?: (items: BreadcrumbItem[]) => void;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  time: string;
  sources?: AiSource[];
  suggestions?: string[];
}

const SAMPLE_PROMPTS = [
  {
    icon: MapPin,
    title: 'Lisboa',
    prompt: 'O que posso fazer em Lisboa?',
    category: 'Território',
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20',
  },
  {
    icon: Globe,
    title: 'Portugal',
    prompt: 'Que comunidades existem em Portugal?',
    category: 'Comunidades',
    color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20',
  },
  {
    icon: Leaf,
    title: 'Ambiente no Brasil',
    prompt: 'Projetos de ambiente no Brasil',
    category: 'Ambiente',
    color: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10 border-teal-200 dark:border-teal-500/20',
  },
  {
    icon: Sparkles,
    title: 'Criar comunidade',
    prompt: 'Como criar uma comunidade na VILA?',
    category: 'Ajuda',
    color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20',
  },
];

const WELCOME_MESSAGE: ChatMessage = {
  id: 'msg-welcome',
  sender: 'ai',
  text: 'Olá! Sou a VILA AI. Pergunta-me sobre projetos e comunidades publicados na VILA. Respondo com os dados do banco e cito cada resultado com um link.',
  time: 'Agora',
  suggestions: [
    'O que posso fazer em Lisboa?',
    'Que comunidades existem em Portugal?',
    'Como criar uma comunidade na VILA?',
  ],
};

export const AiSources: React.FC<{ sources: AiSource[] }> = ({ sources }) => {
  if (sources.length === 0) return null;

  return (
    <div className="mt-3 space-y-1.5 font-sans">
      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Fontes</p>
      {sources.map((fonte) => (
        <a
          key={`${fonte.tipo}-${fonte.id}`}
          href={fonte.link}
          className="block p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#1455AC] transition-colors no-underline"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#1455AC] dark:text-blue-300">
              {fonte.tipo === 'projeto' ? 'Projeto' : 'Comunidade'}
            </span>
            <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-50">{fonte.nome}</p>
          {fonte.detalhe && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{fonte.detalhe}</p>
          )}
        </a>
      ))}
    </div>
  );
};

export const VilaAiView: React.FC<VilaAiViewProps> = ({
  onNavigateToTab,
  onOpenAuth,
  onBreadcrumbChange,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [conversaId, setConversaId] = useState<string | null>(null);
  const [temSessao, setTemSessao] = useState<boolean | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const onBreadcrumbChangeRef = useRef(onBreadcrumbChange);
  onBreadcrumbChangeRef.current = onBreadcrumbChange;

  useEffect(() => {
    onBreadcrumbChangeRef.current?.([{ label: 'VILA AI' }]);
  }, []);

  useEffect(() => {
    let ativo = true;
    api
      .me()
      .then((r) => {
        if (ativo) setTemSessao(Boolean(r.user));
      })
      .catch(() => {
        if (ativo) setTemSessao(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend ?? inputText).trim();
    if (!query || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: query,
      time: 'Agora',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);

    try {
      const { data } = await api.ai(query, conversaId);
      if (data.conversa_id) setConversaId(data.conversa_id);
      if (data.guardada) setTemSessao(true);

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: data.resposta,
        time: 'Agora',
        sources: data.fontes,
        suggestions: data.sugestoes,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const texto =
        err instanceof ApiError
          ? err.message
          : 'Não foi possível falar com a VILA AI. Verifica a ligação e tenta outra vez.';
      setMessages((prev) => [
        ...prev,
        { id: `ai-erro-${Date.now()}`, sender: 'ai', text: texto, time: 'Agora' },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClearChat = () => {
    setConversaId(null);
    setMessages([{ ...WELCOME_MESSAGE, id: `welcome-${Date.now()}` }]);
  };

  return (
    <div className="w-full bg-slate-50 dark:bg-slate-950 min-h-screen text-slate-900 dark:text-slate-50 pb-16 font-sans">
      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-4 sm:pt-6 space-y-6 font-sans">

        {/* Hero Banner: VILA AI */}
        <div className="relative rounded-xl overflow-hidden bg-gradient-to-br from-[#1455AC] via-[#0F3B77] to-emerald-700 p-6 sm:p-8 lg:p-10 text-white shadow-xs font-sans">
          <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
          <div className="relative z-10 max-w-2xl space-y-3 font-sans">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-semibold font-sans">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>VILA AI • Dados reais da plataforma</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight font-sans">
              Pergunta à VILA AI sobre projetos e comunidades
            </h1>

            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-xl font-sans">
              A VILA AI procura no banco os projetos e comunidades publicados. Cita cada resultado com um link directo. Quando não há dados, diz que ainda não tem dados.
            </p>

            <div className="flex flex-wrap gap-2 pt-2 font-sans">
              <span className="text-[11px] bg-white/10 backdrop-blur-md border border-white/20 px-2.5 py-1 rounded-full font-medium font-sans">
                ✦ Projetos publicados
              </span>
              <span className="text-[11px] bg-white/10 backdrop-blur-md border border-white/20 px-2.5 py-1 rounded-full font-medium font-sans">
                ✦ Comunidades publicadas
              </span>
              <span className="text-[11px] bg-white/10 backdrop-blur-md border border-white/20 px-2.5 py-1 rounded-full font-medium font-sans">
                ✦ Dados do banco
              </span>
              <span className="text-[11px] bg-white/10 backdrop-blur-md border border-white/20 px-2.5 py-1 rounded-full font-medium font-sans">
                ✦ Português
              </span>
            </div>
          </div>
        </div>

        {/* Prompt Suggestions Rápidas */}
        <div className="font-sans">
          <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5 font-sans">
            Perguntas de exemplo
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-sans">
            {SAMPLE_PROMPTS.map((sample, idx) => {
              const Icon = sample.icon;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(sample.prompt)}
                  disabled={isTyping}
                  className="p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 shadow-2xs hover:shadow-xs transition-all text-left group cursor-pointer flex flex-col justify-between space-y-2 font-sans disabled:opacity-60"
                >
                  <div className="flex items-center justify-between font-sans">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${sample.color} font-sans`}>
                      {sample.category}
                    </span>
                    <Icon className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-[#1455AC] transition-colors" />
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-50 group-hover:text-[#1455AC] line-clamp-2 font-sans">
                    {sample.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 font-sans">
                    {sample.prompt}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interface Principal do Chat (Grid 12 colunas) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-sans">

          {/* Área de Conversa (8 colunas) */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs flex flex-col h-[650px] overflow-hidden font-sans">

            {/* Cabeçalho do Chat */}
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800 font-sans">
              <div className="flex items-center gap-2.5 font-sans">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#1455AC] to-emerald-600 flex items-center justify-center text-white shadow-2xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="font-sans">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50 font-sans">VILA AI</h2>
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 font-sans">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Responde com dados publicados
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClearChat}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-50 transition-all cursor-pointer font-sans"
                title="Limpar conversa"
              >
                <RefreshCw className="w-3 h-3" />
                <span className="hidden sm:inline">Limpar</span>
              </button>
            </div>

            {/* Histórico de Mensagens */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/30 dark:bg-slate-800 font-sans">
              {messages.map((msg) => {
                const isAi = msg.sender === 'ai';

                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-3 ${isAi ? 'justify-start' : 'justify-end'} font-sans`}
                  >
                    {isAi && (
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#1455AC] to-emerald-600 flex items-center justify-center text-white shrink-0 shadow-2xs">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div className={`max-w-[85%] sm:max-w-[75%] space-y-2 ${isAi ? '' : 'items-end'} font-sans`}>
                      <div
                        className={`p-4 rounded-xl text-xs sm:text-sm leading-relaxed font-sans ${
                          isAi
                            ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-50 shadow-2xs'
                            : 'bg-[#1455AC] text-white font-medium shadow-xs'
                        }`}
                      >
                        <p className="whitespace-pre-line font-sans">{msg.text}</p>

                        {msg.sources && <AiSources sources={msg.sources} />}

                        {msg.suggestions && msg.suggestions.length > 0 && (
                          <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-700 space-y-1.5">
                            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Perguntas sugeridas</p>
                            {msg.suggestions.map((sug, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSend(sug)}
                                disabled={isTyping}
                                className="w-full text-left text-[11px] p-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-700 hover:bg-[#1455AC]/10 text-[#1455AC] dark:text-blue-300 font-medium transition-colors block border border-slate-200/80 dark:border-slate-600 cursor-pointer disabled:opacity-60"
                              >
                                {sug}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Ações da Mensagem AI */}
                      {isAi && (
                        <div className="flex items-center gap-2 px-1 font-sans">
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer font-sans"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-500" />
                                <span className="text-emerald-500 font-sans">Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span className="font-sans">Copiar</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {!isAi && (
                      <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0 font-sans">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })}

              {isTyping && (
                <div className="flex items-center gap-3 font-sans">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#1455AC] to-emerald-600 flex items-center justify-center text-white shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 shadow-2xs flex items-center gap-1.5 font-sans">
                    <span className="w-2 h-2 rounded-full bg-[#1455AC] animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-[#10B981] animate-bounce [animation-delay:0.2s]" />
                    <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-bounce [animation-delay:0.4s]" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Barra de Envio */}
            <div className="p-3.5 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 font-sans">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="flex items-center gap-2 font-sans"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Escreve uma pergunta sobre projetos, comunidades ou países..."
                  maxLength={500}
                  className="flex-1 px-4 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1455AC]/30 focus:border-[#1455AC] text-slate-900 dark:text-slate-50 placeholder-slate-400 dark:placeholder-slate-500 font-sans"
                />

                <button
                  type="submit"
                  disabled={!inputText.trim() || isTyping}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1455AC] to-emerald-600 text-white text-xs sm:text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer font-sans"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Enviar</span>
                </button>
              </form>
            </div>
          </div>

          {/* Coluna Lateral (4 colunas) */}
          <div className="lg:col-span-4 space-y-6 font-sans">

            {/* Como a VILA AI responde */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-2xs space-y-4 font-sans">
              <div className="flex items-center gap-2 font-sans">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 font-sans">
                  Como a VILA AI responde
                </h3>
              </div>

              <div className="space-y-3 font-sans">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 space-y-1 font-sans">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-50 font-sans">
                    <Search className="w-3.5 h-3.5 text-[#1455AC]" />
                    <span>Procura no banco</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-sans">
                    Procura projetos e comunidades publicados por país, cidade ou tema.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 space-y-1 font-sans">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-50 font-sans">
                    <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                    <span>Cita fontes com link</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-sans">
                    Cada projeto e comunidade aparece com um link directo.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 space-y-1 font-sans">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-50 font-sans">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Sem dados, diz que não tem</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-sans">
                    Sem resultados, responde "ainda não tenho dados para essa região".
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 space-y-2 font-sans">
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed font-sans">
                  {temSessao
                    ? 'Sessão iniciada: as tuas conversas ficam guardadas na tua conta.'
                    : 'Entra na tua conta para guardares as tuas conversas.'}
                </p>
                {!temSessao && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth?.('login')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1455AC] text-white text-[11px] font-bold hover:bg-[#0F448A] transition-colors cursor-pointer font-sans"
                  >
                    <LogIn className="w-3 h-3" />
                    Entrar
                  </button>
                )}
              </div>
            </div>

            {/* Atalhos Rápidos */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-2xs space-y-3 font-sans">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 font-sans">
                Explorar a VILA
              </h3>

              <div className="space-y-2 font-sans">
                <button
                  type="button"
                  onClick={() => onNavigateToTab?.('explorar')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-300 hover:bg-blue-50/50 text-left flex items-center justify-between transition-all cursor-pointer group font-sans"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-50 group-hover:text-[#1455AC] font-sans">
                    <Compass className="w-4 h-4 text-[#1455AC]" />
                    <span>Explorar Mundo</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateToTab?.('comunidade')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 text-left flex items-center justify-between transition-all cursor-pointer group font-sans"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-50 group-hover:text-emerald-600 font-sans">
                    <Globe className="w-4 h-4 text-emerald-500" />
                    <span>Comunidade Global</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateToTab?.('impacto')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-purple-300 hover:bg-purple-50/50 text-left flex items-center justify-between transition-all cursor-pointer group font-sans"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-50 group-hover:text-purple-600 font-sans">
                    <Leaf className="w-4 h-4 text-purple-500" />
                    <span>Painel de Impacto Global</span>
                  </div>
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default VilaAiView;
