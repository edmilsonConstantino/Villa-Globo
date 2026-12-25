import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  UserRound,
  Globe2,
  Users,
  Sparkles,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { api, AuthUser, DemoAccount, PAPEL_LABEL } from '../lib/api';

export interface LoginPageProps {
  mode: 'login' | 'register';
  onBack: () => void;
  onSwitchMode: (mode: 'login' | 'register') => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  mode,
  onBack,
  onSwitchMode,
  onAuthenticated,
}) => {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demos, setDemos] = useState<{ password: string; accounts: DemoAccount[] } | null>(null);

  const isRegister = mode === 'register';

  // Ao trocar de modo, limpa o erro (mantém o email já escrito)
  useEffect(() => {
    setError(null);
  }, [mode]);

  // Contas demo para acesso rápido (só no ecrã de entrada)
  useEffect(() => {
    if (isRegister) return;
    api
      .demo()
      .then(setDemos)
      .catch(() => setDemos(null));
  }, [isRegister]);

  const handleDemo = async (account: DemoAccount, demoPassword: string) => {
    setEmail(account.email);
    setPassword(demoPassword);
    setError(null);
    setLoading(true);
    try {
      const result = await api.login(account.email, demoPassword);
      onAuthenticated(result.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = isRegister
        ? await api.register(nome, email, password)
        : await api.login(email, password);
      onAuthenticated(result.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-slate-50 flex flex-col lg:flex-row font-sans">
      {/* Painel de marca (escondido no telemóvel) */}
      <aside className="relative hidden lg:flex lg:w-[46%] xl:w-[42%] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0F2F5C] via-[#1455AC] to-[#0F448A] px-10 xl:px-14 py-10 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #ffffff 1px, transparent 1.4px), radial-gradient(circle at 70% 60%, #ffffff 1px, transparent 1.4px)',
            backgroundSize: '42px 42px, 56px 56px',
          }}
        />

        <div className="relative">
          <div className="inline-flex rounded-2xl bg-white px-4 py-3 shadow-lg">
            <Logo size="md" showTagline={false} />
          </div>
          <p className="mt-5 text-[12px] font-extrabold uppercase tracking-[0.18em] text-blue-100">
            O mundo é uma vila. E nós somos um.
          </p>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-3xl xl:text-4xl font-black leading-tight">
            A tua comunidade começa
            <br />
            <span className="text-[#F58300]">onde tu vives.</span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-blue-100">
            Entra para criar comunidades, juntar-te a projetos e acompanhar o impacto na tua
            região.
          </p>

          <ul className="mt-8 space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <Globe2 className="mt-0.5 w-4 h-4 shrink-0 text-[#F58300]" />
              <span>Territórios do mundo até à tua freguesia.</span>
            </li>
            <li className="flex items-start gap-3">
              <Users className="mt-0.5 w-4 h-4 shrink-0 text-[#F58300]" />
              <span>Comunidades mediadas, sem ruído.</span>
            </li>
            <li className="flex items-start gap-3">
              <Sparkles className="mt-0.5 w-4 h-4 shrink-0 text-[#F58300]" />
              <span>Uma conta, um lugar na rede global.</span>
            </li>
          </ul>
        </div>

        <p className="relative text-[11px] text-blue-200/80">
          VILA GLOBO · Rede cívica global
        </p>
      </aside>

      {/* Formulário */}
      <main className="flex-1 flex flex-col">
        <div className="flex items-center justify-between px-4 sm:px-8 py-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#1455AC] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao site
          </button>
          <div className="lg:hidden">
            <Logo size="sm" showTagline={false} />
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-4 pb-10">
          <div className="w-full max-w-md">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                {isRegister ? 'Criar a tua conta' : 'Entrar na VILA'}
              </h2>
              <p className="mt-1.5 text-[13px] text-slate-500">
                {isRegister
                  ? 'Leva menos de um minuto. Depois escolhes o teu território.'
                  : 'Usa o email e a palavra-passe da tua conta.'}
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {isRegister && (
                  <div>
                    <label htmlFor="nome" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Nome
                    </label>
                    <div className="relative">
                      <UserRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        id="nome"
                        name="nome"
                        type="text"
                        autoComplete="name"
                        required
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        placeholder="O teu nome"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1455AC]/25 focus:border-[#1455AC] transition"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="email" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nome@exemplo.pt"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1455AC]/25 focus:border-[#1455AC] transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Palavra-passe
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                      required
                      minLength={isRegister ? 8 : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isRegister ? 'Pelo menos 8 caracteres' : 'A tua palavra-passe'}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1455AC]/25 focus:border-[#1455AC] transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1455AC] hover:bg-[#0F448A] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold py-2.5 shadow-sm transition-colors cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isRegister ? 'A criar conta…' : 'A entrar…'}
                    </>
                  ) : (
                    <>
                      {isRegister ? 'Criar conta' : 'Entrar'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 text-center text-[12.5px] text-slate-500">
                {isRegister ? 'Já tens conta?' : 'Ainda não tens conta?'}{' '}
                <button
                  type="button"
                  onClick={() => onSwitchMode(isRegister ? 'login' : 'register')}
                  className="font-bold text-[#1455AC] hover:underline cursor-pointer"
                >
                  {isRegister ? 'Entrar' : 'Criar conta'}
                </button>
              </div>
            </div>

            {!isRegister && demos && demos.accounts.length > 0 && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Zap className="w-3.5 h-3.5 text-[#F58300]" />
                    Entrada rápida (contas demo)
                  </p>
                  <span className="text-[11px] text-slate-400">{demos.password}</span>
                </div>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {demos.accounts.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemo(account, demos.password)}
                      className="text-left rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 hover:border-[#1455AC] hover:bg-blue-50/60 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <span className="block text-[12.5px] font-bold text-slate-800 truncate">
                        {account.nome}
                      </span>
                      <span className="block text-[11px] text-slate-500 truncate">
                        {PAPEL_LABEL[account.papel]}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-2.5 text-[11px] text-slate-400">
                  O email fica preenchido em cima. Clica outra vez para trocar de perfil.
                </p>
              </div>
            )}

            <div className="mt-4 flex items-start gap-2 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3">
              <ShieldCheck className="mt-0.5 w-4 h-4 shrink-0 text-emerald-600" />
              <p className="text-[11.5px] leading-relaxed text-slate-500">
                O site público continua aberto sem conta. Só precisas de entrar para participar,
                criar comunidades ou gerir a plataforma.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default LoginPage;
