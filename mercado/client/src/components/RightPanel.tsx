import { ArrowRight, TrendingUp, BarChart3, Smartphone, Quote } from 'lucide-react'
import type { Category, Stats } from '../types'

const emojiById: Record<number, string> = { 1: '🍓', 2: '🍗', 3: '👕', 4: '📱', 5: '👟', 6: '🛍️' }

export default function RightPanel({ stats, categories }: { stats: Stats | null; categories: Category[] }) {
  return (
    <div className="hidden xl:block pr-6">
      <div className="space-y-4">
        {/* Resumo do dia */}
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <BarChart3 className="h-4 w-4 text-brand-600" /> Resumo do dia
            </div>
            <a href="#" className="flex items-center gap-1 text-xs font-medium text-brand-600">Ver mais <ArrowRight className="h-3 w-3" /></a>
          </div>
          {stats && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              {[
                { label: 'Vendedores ativos', ...stats.vendors },
                { label: 'Produtos disponíveis', ...stats.products },
                { label: 'Pesquisas realizadas', ...stats.searches },
                { label: 'Vendas hoje', ...stats.sales },
              ].map(({ label, value, change }) => (
                <div key={label} className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">{label}</p>
                  <p className="text-xl font-bold text-slate-800">{value.toLocaleString('pt-MZ')}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                    <TrendingUp className="h-3 w-3" /> {change}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Categorias em destaque */}
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800">Categorias em destaque</h3>
            <a href="#" className="flex items-center gap-1 text-xs font-medium text-brand-600">Ver todas <ArrowRight className="h-3 w-3" /></a>
          </div>
          <ul className="mt-3 divide-y divide-slate-100">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-base" aria-hidden>
                  {emojiById[c.id] ?? c.icon}
                </span>
                <span className="flex-1 text-sm font-medium text-slate-700">{c.name}</span>
                <span className="text-xs font-semibold text-slate-500">{c.count}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Promo app */}
        <div className="rounded-xl bg-brand-900 p-5 text-white shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-lg font-bold leading-snug">Conecte-se com vendedores, compre com segurança.</h3>
              <p className="mt-2 text-xs text-brand-100">
                O Mercadinho dá privacidade ao comércio informal mas acessível, organizado e confiável.
              </p>
              <button className="mt-3 flex items-center gap-1.5 rounded-full bg-accent-400 px-4 py-2 text-xs font-semibold text-brand-900 hover:bg-accent-500">
                Saiba mais <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <Smartphone className="h-16 w-16 shrink-0 text-brand-400" />
          </div>
        </div>

        {/* Quote */}
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <Quote className="h-5 w-5 text-brand-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            Mais visibilidade para os vendedores. Mais oportunidades para todos.
          </p>
          <p className="mt-2 text-xs text-slate-400">— Equipa Mercadinho</p>
        </div>
      </div>
    </div>
  )
}
