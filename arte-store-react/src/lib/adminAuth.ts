export function getAdminAuthHeader(): string | null {
  try {
    const saved = localStorage.getItem('adminAuth')
    return saved || null
  } catch { return null }
}

export function setAdminAuth(username: string, password: string) {
  const token = 'Basic ' + btoa(`${username}:${password}`)
  try { localStorage.setItem('adminAuth', token) } catch {}
  return token
}

export async function ensureAdminAuth(): Promise<string> {
  const token = getAdminAuthHeader()
  if (!token) throw new Error('Admin no autenticado')
  return token
}

export function clearAdminAuth() {
  try { localStorage.removeItem('adminAuth') } catch {}
}
