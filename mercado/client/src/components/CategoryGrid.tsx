import type { Category } from '../types'

const emojis: Record<number, string> = {
  1: '🍓', 2: '🍖', 3: '👕', 4: '📱', 5: '👟', 6: '🛍️',
}

const tileColors: Record<number, string> = {
  1: 'bg-brand-50 text-brand-700',
  2: 'bg-orange-50 text-orange-700',
  3: 'bg-blue-50 text-blue-700',
  4: 'bg-purple-50 text-purple-700',
  5: 'bg-pink-50 text-pink-700',
  6: 'bg-slate-50 text-slate-700',
}

export default function CategoryGrid({ categories }: { categories: Category[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
      {categories.map((cat) => (
        <button
          key={cat.id}
          className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border border-transparent px-3 py-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${tileColors[cat.id] ?? 'bg-slate-50 text-slate-700'}`}
        >
          <span className="text-2xl" aria-hidden>
            {emojis[cat.id] ?? cat.icon}
          </span>
          <span className="text-xs font-semibold leading-tight">{cat.name}</span>
        </button>
      ))}
    </div>
  )
}
