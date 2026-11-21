import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { refreshAccessToken, setAuthExpiredHandler } from '../lib/api'
import {
  fetchMe,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  updateMe,
} from '../lib/authApi'
import { clearTokens, getRefreshToken } from '../lib/authStorage'
import type {
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
  User,
} from '../types'

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (payload: LoginPayload) => Promise<void>
  register: (payload: RegisterPayload) => Promise<void>
  logout: () => Promise<void>
  updateProfile: (payload: UpdateProfilePayload) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(() => getRefreshToken() !== null)
  const navigate = useNavigate()
  const location = useLocation()
  const locationRef = useRef(location)
  locationRef.current = location

  // A failed refresh during an authenticated call ends the session.
  useEffect(() => {
    setAuthExpiredHandler(() => {
      setUser(null)
      const current = locationRef.current
      navigate('/login', {
        replace: true,
        state: { from: `${current.pathname}${current.search}` },
      })
    })
    return () => setAuthExpiredHandler(null)
  }, [navigate])

  // Restore the session once on start: refresh first, then load the profile.
  useEffect(() => {
    if (!getRefreshToken()) {
      setIsLoading(false)
      return
    }

    let cancelled = false
    const restore = async () => {
      try {
        await refreshAccessToken()
        const restored = await fetchMe()
        if (!cancelled) setUser(restored)
      } catch {
        if (!cancelled) {
          clearTokens()
          setUser(null)
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void restore()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (payload: LoginPayload) => {
    setUser(await loginRequest(payload))
  }, [])

  const register = useCallback(async (payload: RegisterPayload) => {
    setUser(await registerRequest(payload))
  }, [])

  const logout = useCallback(async () => {
    const refresh = getRefreshToken()
    try {
      if (refresh) await logoutRequest(refresh)
    } catch {
      // The local session is cleared even when the server call fails.
    } finally {
      clearTokens()
      setUser(null)
    }
  }, [])

  const updateProfile = useCallback(async (payload: UpdateProfilePayload) => {
    setUser(await updateMe(payload))
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      login,
      register,
      logout,
      updateProfile,
    }),
    [user, isLoading, login, register, logout, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé dans un AuthProvider.')
  return context
}
