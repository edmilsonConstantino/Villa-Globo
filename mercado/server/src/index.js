import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json())
app.use(express.static('public'))

const vendors = [
  {
    id: 1,
    name: 'Dona Celeste',
    category: 'Frutas e Verduras',
    rating: 4.9,
    reviews: 112,
    from: 20,
    distance: 0.7,
    status: 'ativo',
    avatarSeed: 'Celeste',
    products: [
      '/img/prodTomatoes.jpg',
      '/img/prodGreens.jpg',
      '/img/prodBlouse.jpg',
    ],
  },
  {
    id: 2,
    name: 'Miguel Zandamela',
    category: 'Peixes e Mariscos',
    rating: 4.7,
    reviews: 89,
    from: 35,
    distance: 1.1,
    status: 'ativo',
    avatarSeed: 'Miguel',
    products: [
      '/img/prodFish.jpg',
      '/img/prodPrawns.jpg',
      '/img/prodFish.jpg',
    ],
  },
  {
    id: 3,
    name: 'Amina Issa',
    category: 'Roupas e Acessórios',
    rating: 4.4,
    reviews: 63,
    from: 50,
    distance: 2.0,
    status: 'pouco_stock',
    avatarSeed: 'Amina',
    products: [
      '/img/prodShirt.jpg',
      '/img/prodDress.jpg',
      '/img/prodSkirt.jpg',
    ],
  },
  {
    id: 4,
    name: 'Carlos Muchanga',
    category: 'Refeições e Snacks',
    rating: 4.7,
    reviews: 76,
    from: 15,
    distance: 2.4,
    status: 'ativo',
    avatarSeed: 'Carlos',
    products: [
      '/img/prodGreens.jpg',
      '/img/prodTomatoes.jpg',
      '/img/prodBlouse.jpg',
    ],
  },
]

const categories = [
  { id: 1, name: 'Frutas e Verduras', icon: '🍓', count: 482, color: 'bg-brand-50' },
  { id: 2, name: 'Alimentação', icon: '🍖', count: 368, color: 'bg-orange-50' },
  { id: 3, name: 'Vestuário', icon: '👕', count: 276, color: 'bg-blue-50' },
  { id: 4, name: 'Acessórios e Eletrônicos', icon: '📱', count: 198, color: 'bg-purple-50' },
  { id: 5, name: 'Roupas e Calçados', icon: '👟', count: 158, color: 'bg-pink-50' },
  { id: 6, name: 'Outros', icon: '🛍️', count: 89, color: 'bg-slate-50' },
]

const stats = {
  vendors: { value: 248, change: '12%' },
  products: { value: 1482, change: '8%' },
  searches: { value: 892, change: '15%' },
  sales: { value: 637, change: '22%' },
}

app.get('/api/stats', (_req, res) => {
  res.json(stats)
})

app.get('/api/categories', (_req, res) => {
  res.json(categories)
})

app.get('/api/vendors', (_req, res) => {
  res.json(vendors)
})

app.get('/api/vendors/:id', (req, res) => {
  const vendor = vendors.find((v) => String(v.id) === req.params.id)
  if (!vendor) return res.status(404).json({ error: 'Vendedor não encontrado' })
  res.json(vendor)
})

app.get('/api/search', (req, res) => {
  const q = (req.query.q || '').toString().toLowerCase()
  if (!q) return res.json([])
  const results = vendors.filter(
    (v) =>
      v.name.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q),
  )
  res.json(results)
})

const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`✅ API Mercadinho a correr em http://localhost:${PORT}`)
})
