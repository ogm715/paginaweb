import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { DEPARTMENTS, CITIES_BY_DEPT } from '@/lib/geo-co'
import { getAdminAuthHeader } from '@/lib/adminAuth'

export default function Navbar() {
  const { count, setOpen } = useCart()
  const { user, logout, updateProfile } = useAuth()
  
  const [authOpen, setAuthOpen] = useState(false)
  const [openMenu, setOpenMenu] = useState<string|null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [hasAdminToken, setHasAdminToken] = useState<boolean>(() => !!getAdminAuthHeader())
  const nav = useNavigate()

  // Cierra dropdowns al hacer clic fuera o al redimensionar
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null
      if (!t) return
      const item = t.closest('.navbar__menu-item--has-dropdown') as HTMLElement | null
      if (!item) { setOpenMenu(null); return }
    }
    const onResize = () => setOpenMenu(null)
    document.addEventListener('click', onDocClick)
    window.addEventListener('resize', onResize)
    return () => { document.removeEventListener('click', onDocClick); window.removeEventListener('resize', onResize) }
  }, [])

  // Refresca indicador si el token admin cambia en otra pestaña
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === 'adminAuth') setHasAdminToken(!!(e.newValue)) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Bloquea scroll cuando menú móvil está abierto y habilita cerrar con ESC
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = mobileOpen ? 'hidden' : prev || ''
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [mobileOpen])

  return (
    <header className="navbar">
      <div className="navbar__container">
        <Link to="/" className="navbar__brand" aria-label="Disiento">
          <img className="logo" src="/logo-navegador.png" alt="Disiento" />
          <span className="brand-name">Disiento</span>
        </Link>

        <nav className="navbar__menu">
          {/* Menú hamburguesa simplificado, carrito y admin */}
          <button
            className="navbar__icon-btn navbar__hamburger"
            aria-label="Abrir menú"
            aria-expanded={mobileOpen}
            onClick={()=>setMobileOpen(v=>!v)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
          <button className="navbar__icon-btn" onClick={()=>setOpen(true)} aria-label="Abrir carrito">
            🛒<span className="sr-only">Carrito</span>
            {count > 0 && <span className="badge">{count}</span>}
          </button>
          {/* Botón Admin removido del menú principal */}
          <button
            className="navbar__icon-btn"
            onClick={() => { if (user) setProfileOpen(true); else setAuthOpen(true) }}
            aria-label="Mi cuenta"
            title="Mi cuenta"
          >
            {user ? (
              <span className="font-bold">{user.name}</span>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            )}
          </button>
        </nav>

        <div className="navbar__actions" />

        {authOpen && <AuthModal onClose={()=>setAuthOpen(false)} />}
        {profileOpen && user && <ProfileModal user={user} onClose={()=>setProfileOpen(false)} onSave={(name, phone, address, department, city)=>{ try { updateProfile(name, phone, address, department, city); alert('Perfil actualizado'); setProfileOpen(false) } catch (e:any) { alert(e.message) } }} onLogout={()=>{ if (confirm('¿Cerrar sesión?')) { logout(); setProfileOpen(false) } }} />}
      </div>

      {/* Menú móvil (categorías) via portal para robustez de z-index */}
      {mobileOpen && createPortal(
        <div className="navmobile" role="dialog" aria-modal="true" onClick={()=>setMobileOpen(false)}>
          <div className="navmobile__panel" onClick={e=>e.stopPropagation()}>
            <div className="navmobile__header">
              <span className="font-bold">Categorías</span>
              <button className="navbar__icon-btn" aria-label="Cerrar" onClick={()=>setMobileOpen(false)}>×</button>
            </div>
            <div className="navmobile__body">
              <Link to="/" className="navmobile__link" onClick={()=>setMobileOpen(false)}>Inicio</Link>
              <div className="navmobile__group">
                <Link to="/ropa" className="navmobile__link" onClick={()=>setMobileOpen(false)}>Ropa y accesorios</Link>
                <div className="navmobile__sublinks">
                  {['camisetas','camisas','buzos','chaquetas','gorras','accesorios'].map(s => (
                    <Link key={s} to={`/c/${s}`} className="navmobile__sublink" onClick={()=>setMobileOpen(false)}>{s[0].toUpperCase()+s.slice(1)}</Link>
                  ))}
                </div>
              </div>
              <div className="navmobile__group">
                <span className="navmobile__link" style={{pointerEvents:'none'}}>Arte</span>
                <div className="navmobile__sublinks">
                  <Link to="/c/carboncillo" className="navmobile__sublink" onClick={()=>setMobileOpen(false)}>Carboncillo</Link>
                  <Link to="/c/oleo" className="navmobile__sublink" onClick={()=>setMobileOpen(false)}>Óleo pastel</Link>
                </div>
              </div>
              <div className="navmobile__group">
                <span className="navmobile__link" style={{pointerEvents:'none'}}>Retratos personalizados</span>
                <div className="navmobile__sublinks">
                  <Link to="/retratos/mascotas" className="navmobile__sublink" onClick={()=>setMobileOpen(false)}>Mascotas</Link>
                  <Link to="/retratos/personas" className="navmobile__sublink" onClick={()=>setMobileOpen(false)}>Personas</Link>
                </div>
              </div>
              <Link to="/c/hogar" className="navmobile__link" onClick={()=>setMobileOpen(false)}>Hogar</Link>
              {/* Enlace Admin removido del menú móvil */}
              <a href="#cuenta" className="navmobile__link" onClick={(e)=>{ e.preventDefault(); if (user) setProfileOpen(true); else setAuthOpen(true); setMobileOpen(false) }}>Mi cuenta</a>
            </div>
          </div>
        </div>, document.body)
      }
    </header>
  )
}

function AuthModal({ onClose }: { onClose: ()=>void }) {
  const [tab, setTab] = useState<'login'|'register'>('register')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="modal" onClick={onClose}>
      <div className="modal__dialog" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
        <div className="modal__header">
          <h3 className="font-bold">{tab === 'login' ? 'Iniciar sesión' : 'Registro'}</h3>
          <button className="p-2" onClick={onClose} aria-label="Cerrar">×</button>
        </div>
        {tab==='login' ? <LoginForm onDone={onClose} /> : <RegisterForm onDone={onClose} />}
        <div className="modal__actions">
          {tab==='login' ? (
            <>
              <button className="btn btn-primary" form="auth-login-form" type="submit">Ingresar</button>
              <button className="btn btn-ghost" onClick={()=>setTab('register')}>Registrarse</button>
            </>
          ) : (
            <>
              <button className="btn btn-primary" form="auth-register-form" type="submit">Registrarse</button>
              <button className="btn btn-ghost" onClick={()=>setTab('login')}>Iniciar sesión</button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

function LoginForm({ onDone }: { onDone: ()=>void }) {
  const { login } = useAuth()
  return (
    <form id="auth-login-form" className="modal__content" onSubmit={(e)=>{ e.preventDefault(); const f = new FormData(e.currentTarget); try { login(String(f.get('email')), String(f.get('password'))); onDone(); alert('Bienvenido/a') } catch (err:any) { alert(err.message) } }}>
      <label className="row">
        <span className="field-label">Email</span>
        <input name="email" type="email" required className="field-input" />
      </label>
      <label className="row">
        <span className="field-label">Contraseña</span>
        <input name="password" type="password" required className="field-input" />
      </label>
    </form>
  )
}

function RegisterForm({ onDone }: { onDone: ()=>void }) {
  const { register } = useAuth()
  const [dept, setDept] = useState('')
  const [city, setCity] = useState('')
  return (
    <form id="auth-register-form" className="modal__content" onSubmit={(e)=>{ e.preventDefault(); const f = new FormData(e.currentTarget); try { register(String(f.get('name')), String(f.get('email')), String(f.get('password')), String(f.get('phone')||''), String(f.get('address')||''), String(f.get('department')||''), String(f.get('city')||'')); onDone(); alert('Cuenta creada') } catch (err:any) { alert(err.message) } }}>
      <label className="row">
        <span className="field-label">Nombre</span>
        <input name="name" required className="field-input" />
      </label>
      <label className="row">
        <span className="field-label">Dirección de envío</span>
        <input name="address" required className="field-input" placeholder="Calle 123 #45-67, Apto 101" />
      </label>
      <div style={{ display:'grid', gap:12, gridTemplateColumns:'1fr 1fr' }}>
        <label className="row">
          <span className="field-label">Departamento</span>
          <select name="department" required className="field-input" value={dept} onChange={e=>{ setDept(e.target.value); setCity('') }}>
            <option value="" disabled>Selecciona…</option>
            {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="row">
          <span className="field-label">Ciudad</span>
          <select name="city" required className="field-input" value={city} onChange={e=>setCity(e.target.value)} disabled={!dept}>
            <option value="" disabled>Selecciona…</option>
            {(CITIES_BY_DEPT[dept]||[]).map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <label className="row">
        <span className="field-label">Email</span>
        <input name="email" type="email" required className="field-input" />
      </label>
      <label className="row">
        <span className="field-label">Teléfono</span>
        <input name="phone" type="tel" required pattern="[+0-9\s()-]{7,}" placeholder="+57 316 134 2246" className="field-input" />
      </label>
      <label className="row">
        <span className="field-label">Contraseña</span>
        <input name="password" type="password" required minLength={6} className="field-input" />
      </label>
    </form>
  )
}

function ProfileModal({ user, onClose, onSave, onLogout }: { user: { id: string; name: string; email: string; phone?: string; address?: string; department?: string; city?: string }, onClose: ()=>void, onSave: (name: string, phone: string, address: string, department: string, city: string)=>void, onLogout: ()=>void }) {
  const [dept, setDept] = useState(user.department || '')
  const [city, setCity] = useState(user.city || '')
  return createPortal(
    <div className="modal" onClick={onClose}>
      <div className="modal__dialog" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
        <div className="modal__header">
          <h3 className="font-bold">Mi perfil</h3>
          <button className="p-2" onClick={onClose} aria-label="Cerrar">×</button>
        </div>
        <form className="modal__content" onSubmit={(e)=>{ e.preventDefault(); const f = new FormData(e.currentTarget); onSave(String(f.get('name')||''), String(f.get('phone')||''), String(f.get('address')||''), String(f.get('department')||''), String(f.get('city')||'')) }}>
          <label className="row">
            <span className="field-label">Nombre</span>
            <input name="name" defaultValue={user.name} required className="field-input" />
          </label>
          <label className="row">
            <span className="field-label">Dirección de envío</span>
            <input name="address" defaultValue={user.address||''} required className="field-input" />
          </label>
          <div style={{ display:'grid', gap:12, gridTemplateColumns:'1fr 1fr' }}>
            <label className="row">
              <span className="field-label">Departamento</span>
              <select name="department" required className="field-input" value={dept} onChange={e=>{ setDept(e.target.value); setCity('') }}>
                <option value="" disabled>Selecciona…</option>
                {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <label className="row">
              <span className="field-label">Ciudad</span>
              <select name="city" required className="field-input" value={city} onChange={e=>setCity(e.target.value)} disabled={!dept}>
                <option value="" disabled>Selecciona…</option>
                {(CITIES_BY_DEPT[dept]||[]).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <label className="row">
            <span className="field-label">Email</span>
            <input defaultValue={user.email} disabled className="field-input" />
          </label>
          <label className="row">
            <span className="field-label">Teléfono</span>
            <input name="phone" type="tel" required pattern="[+0-9\s()-]{7,}" defaultValue={user.phone||''} placeholder="+57 316 134 2246" className="field-input" />
          </label>
          <div className="modal__actions">
            <button type="button" className="btn btn-ghost" onClick={onLogout}>Cerrar sesión</button>
            <button className="btn btn-primary" type="submit">Guardar</button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}
