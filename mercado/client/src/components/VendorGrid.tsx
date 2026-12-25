import { Heart, MapPin, Star, ShieldCheck } from 'lucide-react'
import type { Vendor } from '../types'

const productImgs: Record<string, string[]> = {
  'Frutas e Verduras': ['/img/prodTomatoes.jpg', '/img/prodGreens.jpg', '/img/prodBlouse.jpg'],
  'Peixes e Mariscos': ['/img/prodFish.jpg', '/img/prodPrawns.jpg', '/img/prodFish.jpg'],
  'Roupas e Acessórios': ['/img/prodShirt.jpg', '/img/prodDress.jpg', '/img/prodSkirt.jpg'],
  'Refeições e Snacks': ['/img/prodGreens.jpg', '/img/prodTomatoes.jpg', '/img/prodBlouse.jpg'],
}

const statusStyles: Record<Vendor['status'], { label: string; cls: string }> = {
  ativo: { label: 'Ativo', cls: 'bg-brand-600 text-white' },
  pouco_stock: { label: 'Pouco stock', cls: 'bg-amber-500 text-white' },
  esgotado: { label: 'Esgotado', cls: 'bg-rose-500 text-white' },
  offline: { label: 'Offline', cls: 'bg-slate-500 text-white' },
}

export default function VendorGrid({ vendors }: { vendors: Vendor[] }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-800">Vendedores próximos</h3>
        <a href="#" className="text-sm font-medium text-brand-600 hover:text-brand-800">Ver todos →</a>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {vendors.map((v) => {
          const st = statusStyles[v.status]
          return (
            <div key={v.id} className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:shadow-md">
              <div className="relative h-36">
                <img
                  src={`/img/vendor${v.avatarSeed[0].toUpperCase()}${v.avatarSeed.slice(1)}.jpg`}
                  alt={v.name}
                  className="h-full w-full object-cover"
                />
                <button className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-slate-500 shadow-sm hover:text-rose-500">
                  <Heart className="h-4 w-4" />
                </button>
                <div className="absolute bottom-2 left-2 flex items-center gap-2">
                  <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${st.cls}`}>
                    <ShieldCheck className="h-3 w-3" /> {st.label}
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    <MapPin className="h-3 w-3" /> {v.distance} km
                  </span>
                </div>
              </div>
              <div className="p-3">
                <h4 className="font-semibold text-slate-800">{v.name}</h4>
                <p className="text-xs text-slate-500">{v.category}</p>
                <div className="mt-1.5 flex items-center gap-1 text-xs">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span className="font-semibold text-slate-700">{v.rating}</span>
                  <span className="text-slate-400">({v.reviews})</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-brand-600">A partir de {v.from} MT</p>
                <div className="mt-2 flex gap-1.5">
                  {(productImgs[v.category] ?? []).map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt=""
                      className="h-10 w-10 rounded-md object-cover ring-1 ring-slate-200"
                    />
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
