import React, { useState, useEffect, useRef } from 'react';
import { X, Sparkles, Send, Bot, User } from 'lucide-react';
import { api, ApiError, type AiSource } from '../lib/api';
import { AiSources } from './VilaAiView';

interface VilaAiChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToCountry?: (countryId: string) => void;
}

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  time: string;
  sources?: AiSource[];
  suggestions?: string[];
}

const WELCOME_MESSAGE: Message = {
  id: 'msg-1',
  sender: 'ai',
  text: 'Olá! Sou a VILA AI. Pergunta-me sobre projetos e comunidades publicados na VILA.',
  time: 'Agora',
  suggestions: [
    'O que posso fazer em Lisboa?',
    'Como criar uma comunidade na VILA?',
    'Quais os projetos publicados em Portugal?',
  ],
};

export const VilaAiChatModal: React.FC<VilaAiChatModalProps> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [conversaId, setConversaId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages, isTyping]);

  if (!isOpen) return null;

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend ?? inputText).trim();
    if (!query || isTyping) return;

    const userMsg: Message = {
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

      const aiMsg: Message = {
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

  return (
    <div
      id="vila-ai-chat-backdrop"
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="vila-ai-chat-modal"
        className="bg-white dark:bg-slate-900 w-full max-w-lg h-[80vh] sm:h-[600px] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden animate-in slide-in-from-bottom-6 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-[#1455AC] text-white flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-xs flex items-center justify-center border border-white/20">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-base font-bold font-sans">VILA AI</h3>
              <p className="text-[11px] text-white/80 flex items-center gap-1.5 font-sans">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Responde com dados publicados
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black/10 hover:bg-black/20 text-white transition-colors cursor-pointer"
            aria-label="Fechar VILA AI"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/60 dark:bg-slate-800 font-sans">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${
                msg.sender === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  msg.sender === 'user'
                    ? 'bg-[#1455AC] text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-[#1455AC]'
                }`}
              >
                {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`max-w-[80%] rounded-xl p-3 text-xs leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-[#1455AC] text-white rounded-tr-xs shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 border border-slate-200 dark:border-slate-700 rounded-tl-xs shadow-xs'
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>

                {msg.sources && <AiSources sources={msg.sources} />}

                <span
                  className={`text-[9px] block mt-1 ${
                    msg.sender === 'user' ? 'text-blue-100 text-right' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {msg.time}
                </span>

                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Perguntas sugeridas:</p>
                    {msg.suggestions.map((sug, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSend(sug)}
                        disabled={isTyping}
                        className="w-full text-left text-[11px] p-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-[#1455AC]/10 text-[#1455AC] font-medium transition-colors block border border-slate-200/80 dark:border-slate-700 cursor-pointer disabled:opacity-60"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 text-xs pl-9">
              <div className="w-2 h-2 rounded-full bg-[#1455AC] animate-bounce" />
              <div className="w-2 h-2 rounded-full bg-[#f58300] animate-bounce [animation-delay:0.2s]" />
              <div className="w-2 h-2 rounded-full bg-[#1455AC] animate-bounce [animation-delay:0.4s]" />
              <span>A VILA AI está a procurar...</span>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2"
        >
          <input
            type="text"
            placeholder="Pergunta à VILA AI sobre projetos e comunidades..."
            value={inputText}
            maxLength={500}
            onChange={(e) => setInputText(e.target.value)}
            className="flex-1 px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-[#1455AC] text-slate-900 dark:text-slate-50 font-sans"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isTyping}
            className="p-2.5 rounded-xl bg-[#1455AC] text-white disabled:opacity-40 hover:bg-[#0F448A] transition-colors cursor-pointer"
            aria-label="Enviar mensagem"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
