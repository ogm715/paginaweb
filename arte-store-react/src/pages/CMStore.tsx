import ProductCard from '@/components/ProductCard'
import RotatingHeroTile from '@/components/RotatingHeroTile'
import type { Product } from '@/lib/types'
import { useEffect, useMemo, useState } from 'react'
import { API_BASE, IS_MOCK } from '@/lib/format'
import { loadMockProductsWithFallback } from '@/lib/mockStore'

const CLOTHING_CATEGORIES = ['camisetas','camisas','buzos','chaquetas','gorras','accesorios'] as const

export default function CMStore() {
  const [list, setList] = useState<Product[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const title = useMemo(() => 'Ropa y accesorios', [])

  useEffect(() => {
    const ac = new AbortController()
    setLoading(true)
    setError(null)
    if (IS_MOCK) {
      loadMockProductsWithFallback()
        .then((all: Product[]) => {
          const items = all.filter(p => CLOTHING_CATEGORIES.includes(p.category as any))
          setList(items)
        })
        .catch(() => setError('No se pudo cargar la tienda'))
        .finally(() => setLoading(false))
    } else {
      // Trae todo y filtra en el cliente para múltiples categorías
      fetch(`${API_BASE}/api/products`, { signal: ac.signal })
        .then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json() })
        .then(data => { const all: Product[] = Array.isArray(data.items) ? data.items : []; setList(all.filter(p => CLOTHING_CATEGORIES.includes(p.category as any))) })
        .catch(err => { if ((err as any).name !== 'AbortError') setError('No se pudo cargar la tienda') })
        .finally(() => setLoading(false))
    }
    return () => ac.abort()
  }, [])

  return (
    <main className="container section">
      {/* Section title + description */}
      <h1 className="font-bold" style={{ marginBottom: '1rem', fontSize: '1.5rem' }}>{title}</h1>
      <p className="section-desc">Explora nuestra colección de prendas y accesorios seleccionados. Calidad, diseño y confort en cada detalle.</p>
      {/* Gender sub-tiles: Hombre / Mujer */}
      <div className="hero-tiles hero-tiles--sub">
        <RotatingHeroTile to="/ropa?g=hombre" title="Hombre" images={[ '/hombre.jpg' ]} intervalMs={4200} />
        <RotatingHeroTile to="/ropa?g=mujer" title="Mujer" images={[ '/mujer.jpg' ]} intervalMs={4200} />
      </div>
      {/* Product list (only clothing categories) */}
      {loading ? (
        <p className="text-muted">Cargando…</p>
      ) : error ? (
        <p style={{ color:'#ff7b7b' }}>{error}</p>
      ) : list.length ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {list.map(p => <ProductCard key={p.id} p={p} />)}
        </div>
      ) : (
        <div style={{border:'1px dashed var(--border)', borderRadius:12, padding:'1rem', background:'#0f1117'}}>
          <p className="text-muted" style={{margin:0}}>No hay productos aún. Vuelve pronto.</p>
        </div>
      )}
    </main>
  )
}
