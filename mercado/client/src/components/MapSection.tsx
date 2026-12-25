import { Filter, MapPin, Plus, Minus, Crosshair } from 'lucide-react'

const pins = [
  { top: '20%', left: '18%', color: 'bg-brand-600' },
  { top: '35%', left: '40%', color: 'bg-amber-500' },
  { top: '25%', left: '60%', color: 'bg-brand-600' },
  { top: '15%', left: '78%', color: 'bg-rose-500' },
  { top: '55%', left: '28%', color: 'bg-rose-500' },
  { top: '65%', left: '52%', color: 'bg-amber-500' },
  { top: '70%', left: '70%', color: 'bg-brand-600' },
  { top: '45%', left: '85%', color: 'bg-brand-600' },
]

export default function MapSection() {
  return (
    <div className="relative h-[420px] overflow-hidden rounded-2xl border border-slate-200 bg-[#e8f0e4] shadow-sm">
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 800 400"
        preserveAspectRatio="xMidYMid slice"
      >
        <rect width="800" height="400" fill="#dcead8" />
        <path d="M520 0 L800 0 L800 400 L640 400 C620 300, 600 150, 520 0 Z" fill="#a8d0e6" />
        <path d="M0 320 Q200 280 400 320 L400 400 L0 400 Z" fill="#c9dcc0" />
        <g stroke="#b8c9b2" strokeWidth="6" fill="none">
          <path d="M100 0 L100 400" />
          <path d="M250 0 L250 400" />
          <path d="M400 0 L400 400" />
          <path d="M0 100 L520 100" />
          <path d="M0 220 L520 220" />
          <path d="M0 320 L640 320" />
        </g>
      </svg>
      {pins.map((pin, i) => (
        <div
          key={i}
          className="absolute -translate-x-1/2 -translate-y-full"
          style={{ top: pin.top, left: pin.left }}
        >
          <div className={`grid h-8 w-8 place-items-center rounded-full ${pin.color} text-white shadow-lg ring-2 ring-white`}>
            <MapPin className="h-4 w-4" />
          </div>
          <div className={`mx-auto h-2 w-2 rotate-45 -translate-y-1 ${pin.color}`} />
        </div>
      ))}
      <div className="absolute right-4 top-4 rounded-lg bg-white/95 p-3 text-xs shadow-md">
        <p className="mb-2 font-semibold text-slate-800">Legenda</p>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-brand-600" /> Ativo</div>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" /> Offline</div>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Pouco stock</div>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Esgotado</div>
        </div>
      </div>
      <button className="absolute left-4 top-4 flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
        <Filter className="h-3.5 w-3.5" /> Todas as categorias
      </button>
      <div className="absolute bottom-4 right-4 flex flex-col gap-2">
        <button className="grid h-9 w-9 place-items-center rounded-lg bg-white text-slate-700 shadow-sm"><Plus className="h-4 w-4" /></button>
        <button className="grid h-9 w-9 place-items-center rounded-lg bg-white text-slate-700 shadow-sm"><Minus className="h-4 w-4" /></button>
        <button className="grid h-9 w-9 place-items-center rounded-lg bg-white text-slate-700 shadow-sm"><Crosshair className="h-4 w-4" /></button>
      </div>
    </div>
  )
}
