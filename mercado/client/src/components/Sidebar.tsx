import {
  Home, Map, Users, ShoppingCart, MessageCircle, Bell, User,
  Bot, ArrowRight, ShoppingBag,
} from 'lucide-react'

const navItems = [
  { label: 'Início', icon: Home, active: true },
  { label: 'Mapa', icon: Map },
  { label: 'Vendedores', icon: Users },
  { label: 'Produtos', icon: ShoppingCart },
  { label: 'Mensagens', icon: MessageCircle, badge: 3 },
  { label: 'Notificações', icon: Bell, badge: 5 },
  { label: 'Meu perfil', icon: User },
]

const Logo = () => (
  <div className="flex items-center gap-2.5">
    <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-white shadow-md">
      <ShoppingBag className="h-5 w-5" />
    </div>
    <div>
      <h1 className="text-xl font-bold leading-tight text-brand-900">Mercadinho</h1>
      <p className="text-[11px] leading-tight text-slate-500">O comércio informal mais perto de si</p>
    </div>
  </div>
)

export default function Sidebar() {
  return (
    <aside className="hidden w-[230px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="p-5">
        <Logo />
      </div>
      <nav className="flex-1 px-3">
        <ul className="space-y-1">
          {navItems.map(({ label, icon: Icon, active, badge }) => (
            <li key={label}>
              <a
                href="#"
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-brand-700'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span className="flex-1">{label}</span>
                {badge && (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-rose-500 text-[11px] font-semibold text-white">
                    {badge}
                </span>
                )}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="m-3 rounded-xl bg-brand-50 p-4 text-center shadow-sm">
        <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-white">
          <Bot className="h-5 w-5" />
        </div>
        <p className="mt-2 text-xs font-semibold text-brand-900">Fale com a BRADA</p>
        <p className="mt-1 text-[11px] text-slate-500">
          Encontre o vendedor certo, só com uma mensagem.
        </p>
        <button className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md bg-brand-600 py-2 text-xs font-semibold text-white hover:bg-brand-700">
          Conversar agora <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  )
}
