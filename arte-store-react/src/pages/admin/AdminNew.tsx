import { useEffect, useState } from 'react'
import { API_BASE, IS_MOCK } from '@/lib/format'
import { Link, useNavigate } from 'react-router-dom'
import { upsertMockProduct } from '@/lib/mockStore'
import { useAuth } from '@/context/AuthContext'
import { ensureAdminAuth, clearAdminAuth } from '@/lib/adminAuth'
import { uploadImage } from '@/lib/uploader'

const CLOTHING = ['camisetas','camisas','buzos','chaquetas','gorras','accesorios'] as const
const ART_SUBS = ['religiosos','animales','paisajes','abstractos','futbol','retratos_mascotas','retratos_personas'] as const

export default function AdminNew() {
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [imageUrl, setImageUrl] = useState<string>('')
  const { user } = useAuth()
  const [cat, setCat] = useState<string>('carboncillo')
  const [sub, setSub] = useState<string>('religiosos')
  const nav = useNavigate()
  useEffect(() => { if (!IS_MOCK) ensureAdminAuth().catch(()=>nav('/disiento/admin', { replace: true })) }, [])
  return (
    <main className="container section">
      <form style={{ display:'grid', gap:12 }} onSubmit={async (e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget as HTMLFormElement)
        const data: any = Object.fromEntries(f.entries())
        // Asegurar que use el valor actual de imagen si se subió
        if (imageUrl) data.image = imageUrl
        data.price = Number(data.price || 0)
        data.stock = Number(data.stock || 0)
        setSaving(true)
        try {
          if (IS_MOCK) {
            upsertMockProduct(data)
          } else {
            const auth = await ensureAdminAuth()
            const r = await fetch(`${API_BASE}/api/admin/products`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': auth }, body: JSON.stringify(data) })
            const j = await r.json(); if (!r.ok) throw new Error(j?.error || 'No se pudo crear')
          }
          alert('Producto creado')
          nav('/admin/products')
        } catch (e: any) { alert(e?.message || String(e)) }
        finally { setSaving(false) }
      }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <h2 className="font-bold">Nuevo producto</h2>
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
          <label className="row"><span className="field-label">ID</span><input name="id" required className="field-input" placeholder="c-rel-02" /></label>
          <label className="row"><span className="field-label">Título</span><input name="title" required className="field-input" /></label>
          <label className="row" style={{ gridColumn:'1 / -1' }}><span className="field-label">Descripción</span><input name="desc" required className="field-input" /></label>
          <label className="row"><span className="field-label">Categoría</span>
            <select name="category" required className="field-input" value={cat} onChange={e=>{ const v=e.target.value; setCat(v); setSub((v==='carboncillo'||v==='oleo')?ART_SUBS[0]:'general') }}>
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
            <input name="size" required className="field-input" placeholder="30x40 cm" />
          </label>
          <label className="row"><span className="field-label">Precio (miles COP)</span><input name="price" type="number" min="0" step="1" required className="field-input" /></label>
          <label className="row"><span className="field-label">Stock</span><input name="stock" type="number" min="0" step="1" required className="field-input" /></label>
          <label className="row" style={{ gridColumn:'1 / -1' }}>
            <span className="field-label">Imagen (URL)</span>
            <input name="image" className="field-input" placeholder="/images/archivo.jpg" value={imageUrl} onChange={e=>setImageUrl(e.target.value)} />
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
              <span className="text-muted" style={{ fontSize:12 }}>{uploading ? 'Subiendo…' : 'Puedes subir una imagen para autocompletar la URL'}</span>
            </div>
            {imageUrl ? <img src={imageUrl} alt="preview" style={{ maxWidth:240, borderRadius:8, border:'1px solid var(--border)' }} /> : null}
          </div>
        </div>
 
        <div>
          <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Crear'}</button>
        </div>
      </form>
    </main>
  )
}
