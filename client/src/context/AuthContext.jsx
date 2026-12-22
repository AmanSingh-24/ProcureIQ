// React context providing authentication state, session restoration, and actions.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { authApi } from '../api/auth.js'
import { TOKEN_KEY, setUnauthorizedHandler } from '../api/http.js'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  const signOut = useCallback(
    (redirect = true) => {
      localStorage.removeItem(TOKEN_KEY)
      setToken(null)
      setUser(null)
      if (redirect) {
        navigate('/login', { replace: true })
      }
    },
    [navigate],
  )

  const signIn = useCallback(({ token: nextToken, user: nextUser }) => {
    localStorage.setItem(TOKEN_KEY, nextToken)
    setToken(nextToken)
    setUser(nextUser)
  }, [])

  const refreshUser = useCallback(async () => {
    const data = await authApi.me()
    setUser(data.user)
    return data.user
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut(true)
    })
    return () => setUnauthorizedHandler(null)
  }, [signOut])

  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY)
    if (!storedToken) {
      return
    }

    let cancelled = false

    authApi
      .me()
      .then((data) => {
        if (!cancelled) {
          setToken(storedToken)
          setUser(data.user)
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_KEY)
          setToken(null)
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      signIn,
      signOut,
      refreshUser,
    }),
    [user, token, loading, signIn, signOut, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
