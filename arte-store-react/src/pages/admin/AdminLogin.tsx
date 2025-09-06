import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminAuthHeader, setAdminAuth } from '@/lib/adminAuth'

export default function AdminLogin() {
  const nav = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    // Si ya hay token admin, pasar directamente al panel
    if (getAdminAuthHeader()) nav('/admin/products', { replace: true })
  }, [nav])

  return (
    <main className="container section" style={{ maxWidth: 420 }}>
      <h2 className="font-bold" style={{ marginBottom: 12 }}>Acceso administrador</h2>
      <p className="text-muted" style={{ marginBottom: 16 }}>Ingresa con tu usuario y contraseña de administrador para gestionar los productos.</p>
      {error && <p style={{ color:'#ff7b7b', marginBottom: 12 }}>{error}</p>}
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setError(null)
          setBusy(true)
          try {
            // Guardar el token en localStorage. La API validará al usarlo.
            const token = setAdminAuth(username.trim(), password)
            if (!token) throw new Error('No se pudo guardar la sesión')
            // Comprobación optativa: navegar al panel; si el token es inválido, las acciones fallarán.
            nav('/admin/products', { replace: true })
          } catch (e: any) {
            setError(e?.message || 'Error inesperado')
          } finally {
            setBusy(false)
          }
        }}
        style={{ display:'grid', gap: 12 }}
      >
        <label className="row">
          <span className="field-label">Usuario</span>
          <input className="field-input" value={username} onChange={e=>setUsername(e.target.value)} required autoFocus />
        </label>
        <label className="row">
          <span className="field-label">Contraseña</span>
          <input type="password" className="field-input" value={password} onChange={e=>setPassword(e.target.value)} required />
        </label>
        <div>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
        </div>
      </form>
    </main>
  )
}

