import { ArrowRight } from 'lucide-react'

export default function HeroBanner() {
  return (
    <div
      className="relative h-64 overflow-hidden rounded-2xl"
      style={{
        backgroundImage: 'url(/img/heroVendors.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-l from-brand-900/70 via-brand-900/50 to-transparent" />
      <div className="relative z-10 flex h-full flex-col justify-center p-10 text-white max-w-lg">
        <h2 className="text-3xl font-bold leading-snug drop-shadow-md">
          Encontre vendedores
          <br />
          perto de si!
        </h2>
        <p className="mt-3 text-sm text-brand-50">
          Produtos frescos, preços justos e muito mais.
        </p>
        <button className="mt-6 flex w-fit items-center gap-2 rounded-full bg-accent-400 px-6 py-3 text-sm font-semibold text-brand-900 shadow-md hover:bg-accent-500">
          Ver no mapa <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
