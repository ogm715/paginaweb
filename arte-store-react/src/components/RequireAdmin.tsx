import { Navigate, useLocation } from 'react-router-dom'
import { getAdminAuthHeader } from '@/lib/adminAuth'

export default function RequireAdmin({ children }: { children: React.ReactNode }) {
  const loc = useLocation()
  const token = getAdminAuthHeader()
  if (!token) return <Navigate to="/disiento/admin" replace state={{ from: loc }} />
  return <>{children}</>
}

