'use client'
import { createContext, useContext, useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'

interface User {
  id: string
  name: string
  email: string
  role: string
}

const AuthContext = createContext<{
  user: User | null
  loading: boolean
  logout: () => void
}>({ user: null, loading: true, logout: () => {} })

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]       = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  // mounted prevents any user state from leaking into SSR / initial hydration
  const [mounted, setMounted] = useState(false)

  const router   = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    // Mark as mounted first — this makes the initial client render match the
    // server render (both have user=null), then we fetch the real auth state.
    setMounted(true)

    fetch('/api/auth')
      .then(r => { if (!r.ok) throw new Error('Auth check failed'); return r.json() })
      .then(d => {
        setUser(d.user)
        setLoading(false)
        if (!d.user && pathname !== '/login') {
          router.replace('/login')
        }
      })
      .catch(() => {
        setLoading(false)
        if (pathname !== '/login') router.replace('/login')
      })
  // Only run on mount — pathname changes must not retrigger a full auth refetch
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const logout = async () => {
    await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    })
    setUser(null)
    router.replace('/login')
  }

  // Expose user only after client mount to prevent SSR/hydration mismatch.
  // Before mount: user=null, loading=true (matches server render exactly).
  // After mount: real user value from the auth fetch.
  const contextValue = {
    user:    mounted ? user    : null,
    loading: mounted ? loading : true,
    logout,
  }

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)