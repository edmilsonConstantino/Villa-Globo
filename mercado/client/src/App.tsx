import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import HeroBanner from './components/HeroBanner'
import CategoryGrid from './components/CategoryGrid'
import MapSection from './components/MapSection'
import VendorGrid from './components/VendorGrid'
import RightPanel from './components/RightPanel'
import type { Category, Stats, Vendor } from './types'
import { useEffect, useState } from 'react'

export default function App() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])

  useEffect(() => {
    Promise.all([
      fetch('/api/stats').then((r) => r.json()),
      fetch('/api/categories').then((r) => r.json()),
      fetch('/api/vendors').then((r) => r.json()),
    ])
      .then(([s, c, v]) => {
        setStats(s)
        setCategories(c)
        setVendors(v)
      })
      .catch(console.error)
  }, [])

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <TopBar />
        <div className="grid grid-cols-[1fr_320px] gap-4 px-6 pb-10">
          <div className="space-y-5">
            <HeroBanner />
            <CategoryGrid categories={categories} />
            <MapSection />
            <VendorGrid vendors={vendors} />
          </div>
          <RightPanel stats={stats} categories={categories} />
        </div>
      </main>
    </div>
  )
}
