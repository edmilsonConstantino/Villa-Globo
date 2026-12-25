import { Bell, ChevronDown, MapPin, Search } from 'lucide-react'

export default function TopBar() {
  return (
    <div className="sticky top-0 z-20 flex items-center gap-4 bg-white px-6 py-4 shadow-sm">
      <div className="relative flex-1 max-w-xl">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="O que procura hoje? (ex.: frutas, roupa, eletrônicos...)"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>
      <button className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-brand-800">
        <MapPin className="h-4 w-4 text-brand-600" />
        Maputo
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      <button className="relative p-2 text-slate-500 hover:text-slate-700">
        <Bell className="h-5 w-5" />
        <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500" />
      </button>
      <div className="flex items-center gap-2">
        <img
          src="/img/vendorMiguel.jpg"
          alt="Perfil"
          className="h-9 w-9 rounded-full object-cover"
        />
        <span className="hidden sm:block text-sm font-medium text-slate-700">Edmilson</span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </div>
    </div>
  )
}
