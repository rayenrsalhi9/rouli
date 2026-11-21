import { useEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const redirectRef = useRef(false)

  // Navigate imperatively and only once: a rendered <Navigate> would fire again
  // on every render while the exiting page is still mounted by AnimatePresence.
  useEffect(() => {
    if (isLoading || isAuthenticated || redirectRef.current) return
    redirectRef.current = true
    navigate('/login', {
      replace: true,
      state: { from: `${location.pathname}${location.search}` },
    })
  }, [isAuthenticated, isLoading, location.pathname, location.search, navigate])

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[100svh] items-center justify-center bg-surface"
      >
        <span className="sr-only">Chargement…</span>
        <span
          aria-hidden="true"
          className="size-6 animate-spin rounded-full border-2 border-neutral-200 border-t-brand motion-reduce:animate-none"
        />
      </div>
    )
  }

  if (!isAuthenticated) return null

  return <>{children}</>
}
