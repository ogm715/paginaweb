import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import type { Product } from '@/lib/types'
import { API_BASE, fmtCOP, IS_MOCK } from '@/lib/format'
import { ensureAdminAuth, clearAdminAuth } from '@/lib/adminAuth'
import { setLastProducts } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { loadMockProductsWithFallback, deleteMockProduct } from '@/lib/mockStore'

export default function AdminProducts() {
  const nav = useNavigate()
  const { user } = useAuth()
  const [items, setItems] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string|null>(null)

  useEffect(() => {
    // Verifica token admin; si no hay, redirige a la pantalla secreta
    if (!IS_MOCK) {
      ensureAdminAuth().catch(() => nav('/disiento/admin', { replace: true }))
    }
    setLoading(true)
    if (IS_MOCK) {
      loadMockProductsWithFallback()
        .then(arr => { setItems(arr); setLastProducts(arr) })
        .catch(() => setError('No se pudo cargar'))
        .finally(() => setLoading(false))
    } else {
      fetch(`${API_BASE}/api/products`)
        .then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json() })
        .then(data => { const arr = Array.isArray(data.items) ? data.items : []; setItems(arr); setLastProducts(arr) })
        .catch(() => setError('No se pudo cargar'))
        .finally(() => setLoading(false))
    }
  }, [])

  return (
    <main className="container section">
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <h2 className="font-bold">Productos</h2>
        <div style={{ display:'flex', gap:8 }}>
          <Link className="btn btn-primary" to="/admin/products/new">Nuevo producto</Link>
          <button className="btn btn-ghost" onClick={()=>{ clearAdminAuth(); nav('/disiento/admin', { replace: true }) }}>Salir admin</button>
        </div>
      </div>
      {user && (
        <div style={{ margin: '8px 0', padding: '8px 12px', border: '1px dashed var(--border)', borderRadius: 8, background:'#c4bfb8' }}>
          <span className="text-muted">Tu contacto para clientes: </span>
          <strong>{user.name}</strong>
          {user.phone ? <> · <strong>{user.phone}</strong></> : <> · <em>sin teléfono</em></>}
        </div>
      )}
      {loading ? <p className="text-muted">Cargando…</p> : error ? <p style={{ color:'#ff7b7b' }}>{error}</p> : (
        <div style={{ overflowX:'auto' }}>
          <table className="w-full text-sm">
            <thead className="text-muted">
              <tr>
                <th className="text-left p-2">ID</th>
                <th className="text-left p-2">Título</th>
                <th className="text-left p-2">Categoría</th>
                <th className="text-left p-2">Precio</th>
                <th className="text-left p-2">Stock</th>
                <th className="text-left p-2">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map(p => (
                <tr key={p.id} style={{ borderTop:'1px solid var(--border)' }}>
                  <td className="p-2" style={{ fontFamily:'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace' }}>{p.id}</td>
                  <td className="p-2">{p.title}</td>
                  <td className="p-2">{p.category}/{p.subcategory}</td>
                  <td className="p-2">{fmtCOP.format(p.price * 1000)}</td>
                  <td className="p-2">{p.stock}</td>
                  <td className="p-2" style={{ display:'flex', gap:8 }}>
                    <Link className="btn btn-secondary" to={`/admin/products/${p.id}`}>Editar</Link>
                    <button className="btn btn-ghost" onClick={async()=>{
                      if (!confirm('¿Eliminar producto?')) return
                      if (IS_MOCK) {
                        const arr = deleteMockProduct(p.id)
                        setItems(arr)
                        return
                      }
                      const auth = await ensureAdminAuth()
                      const r = await fetch(`${API_BASE}/api/admin/products/${p.id}`, { method: 'DELETE', headers: { 'Authorization': auth } })
                      if (!r.ok) { alert('No se pudo eliminar'); return }
                      setItems(prev => prev.filter(x => x.id !== p.id))
                    }}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
