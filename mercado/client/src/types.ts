export interface Vendor {
  id: number
  name: string
  category: string
  rating: number
  reviews: number
  from: number
  distance: number
  status: 'ativo' | 'pouco_stock' | 'esgotado' | 'offline'
  avatarSeed: string
  products: string[]
}

export interface Category {
  id: number
  name: string
  icon: string
  count: number
  color: string
}

export interface Stats {
  vendors: { value: number; change: string }
  products: { value: number; change: string }
  searches: { value: number; change: string }
  sales: { value: number; change: string }
}
