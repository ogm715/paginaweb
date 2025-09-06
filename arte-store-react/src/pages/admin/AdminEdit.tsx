import { useEffect, useState } from 'react'
import { API_BASE, IS_MOCK } from '@/lib/format'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { loadMockProductsWithFallback, upsertMockProduct } from '@/lib/mockStore'
import { useAuth } from '@/context/AuthContext'
import { ensureAdminAuth, clearAdminAuth } from '@/lib/adminAuth'
import { uploadImage } from '@/lib/uploader'

const CLOTHING = ['camisetas','camisas','buzos','chaquetas','gorras','accesorios'] as const
const ART_SUBS = ['religiosos','animales','paisajes','abstractos','futbol','retratos_mascotas','retratos_personas'] as const

export default function AdminEdit() {
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [data, setData] = useState<any>(null)
  const { user } = useAuth()
  const nav = useNavigate()
  const { id } = useParams()
  const [cat, setCat] = useState<string>('carboncillo')
  const [sub, setSub] = useState<string>('religiosos')
  const [imageUrl, setImageUrl] = useState<string>('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        if (IS_MOCK) {
          const arr = await loadMockProductsWithFallback()
          if (!cancelled) setData(arr.find(p => p.id === id))
        } else {
          const auth = await ensureAdminAuth()
          const r = await fetch(`${API_BASE}/api/admin/products/${id}`, { headers: { 'Authorization': auth } })
          const j = await r.json()
          if (!cancelled) setData(j)
        }
      } catch {
        if (!cancelled) nav('/disiento/admin', { replace: true })
      }
    })()
    return () => { cancelled = true }
  }, [id])

  useEffect(() => {
    if (data) {
      setCat(data.category)
      setSub(data.subcategory || (data.category==='carboncillo' || data.category==='oleo' ? ART_SUBS[0] : 'general'))
      setImageUrl(data.image || '')
    }
  }, [data])

  if (!data) return <main className="container section"><p className="text-muted">Cargando…</p></main>

  return (
    <main className="container section">
      <form style={{ display:'grid', gap:12 }} onSubmit={async (e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget as HTMLFormElement)
        const body: any = Object.fromEntries(f.entries())
        if (imageUrl) body.image = imageUrl
        body.price = Number(body.price || 0)
        body.stock = Number(body.stock || 0)
        setSaving(true)
        try {
          if (IS_MOCK) {
            const updated = { ...data, ...body }
            upsertMockProduct(updated)
          } else {
            const auth = await ensureAdminAuth()
            const r = await fetch(`${API_BASE}/api/admin/products/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': auth }, body: JSON.stringify(body) })
            const j = await r.json(); if (!r.ok) throw new Error(j?.error || 'No se pudo guardar')
          }
          alert('Guardado')
          nav('/admin/products')
        } catch (e: any) { alert(e?.message || String(e)) }
        finally { setSaving(false) }
      }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <h2 className="font-bold">Editar producto</h2>
          <div style={{ display:'flex', gap:8 }}>
            <Link className="btn btn-secondary" to="/admin/products">Volver</Link>
            <button className="btn btn-ghost" type="button" onClick={()=>{ clearAdminAuth(); nav('/disiento/admin', { replace: true }) }}>Salir admin</button>
          </div>
        </div>
        {user && (
          <div style={{ margin: '4px 0 8px', padding: '6px 10px', border: '1px dashed var(--border)', borderRadius: 8, background:'#c4bfb8' }}>
            <span className="text-muted">Contacto admin: </span>
            <strong>{user.name}</strong>{user.phone ? <> · <strong>{user.phone}</strong></> : <> · <em>sin teléfono</em></>}
          </div>
        )}
        <div style={{ display:'grid', gap:12, gridTemplateColumns:'1fr 1fr' }}>
          <label className="row"><span className="field-label">ID</span><input value={data.id} disabled className="field-input" /></label>
          <label className="row"><span className="field-label">Título</span><input name="title" defaultValue={data.title} required className="field-input" /></label>
          <label className="row" style={{ gridColumn:'1 / -1' }}><span className="field-label">Descripción</span><input name="desc" defaultValue={data.desc} required className="field-input" /></label>
          <label className="row"><span className="field-label">Categoría</span>
            <select name="category" required className="field-input" value={cat} onChange={e=>{ const v=e.target.value; setCat(v); if (!(v==='carboncillo'||v==='oleo')) setSub('general') }}>
              <option value="carboncillo">carboncillo</option>
              <option value="oleo">oleo</option>
              <option value="hogar">hogar</option>
              {CLOTHING.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="row"><span className="field-label">Subcategoría</span>
            <select name="subcategory" required className="field-input" value={sub} onChange={e=>setSub(e.target.value)}>
              {(cat==='carboncillo'||cat==='oleo' ? ART_SUBS : (['general'] as const)).map(s => {
                const label = String(s).split('_').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ')
                return <option key={s} value={s}>{label}</option>
              })}
            </select>
          </label>
          <label className="row" style={{ gridColumn:'1 / -1' }}>
            <span className="field-label">Medidas</span>
            <input name="size" defaultValue={data.size} required className="field-input" placeholder="30x40 cm" />
          </label>
          <label className="row"><span className="field-label">Precio (miles COP)</span><input name="price" type="number" min="0" step="1" required className="field-input" defaultValue={data.price} /></label>
          <label className="row"><span className="field-label">Stock</span><input name="stock" type="number" min="0" step="1" required className="field-input" defaultValue={data.stock} /></label>
          <label className="row" style={{ gridColumn:'1 / -1' }}>
            <span className="field-label">Imagen (URL)</span>
            <input name="image" className="field-input" value={imageUrl} onChange={e=>setImageUrl(e.target.value)} />
          </label>
          <div style={{ gridColumn:'1 / -1', display:'grid', gap:8 }}>
            <div style={{ display:'flex', gap:8, alignItems:'center' }}>
              <input type="file" accept="image/*" onChange={async (ev) => {
                const file = ev.currentTarget.files?.[0]
                if (!file) return
                try {
                  setUploading(true)
                  const auth = IS_MOCK ? undefined : await ensureAdminAuth()
                  const url = await uploadImage(file, auth)
                  setImageUrl(url)
                } catch (err: any) {
                  alert(err?.message || 'Error subiendo imagen')
                } finally {
                  setUploading(false)
                }
              }} />
              <span className="text-muted" style={{ fontSize:12 }}>{uploading ? 'Subiendo…' : 'Puedes subir una imagen para actualizar la URL'}</span>
            </div>
            {imageUrl ? <img src={imageUrl} alt="preview" style={{ maxWidth:240, borderRadius:8, border:'1px solid var(--border)' }} /> : null}
          </div>
        </div>
        <div>
          <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </main>
  )
}
