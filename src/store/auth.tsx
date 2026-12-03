import { createContext, useContext, useState, type ReactNode } from 'react'

// Prototype-only login. A real build would use the platform's auth
// (e.g. Supabase/Auth0/Bubble) with MFA, hashed passwords and session expiry.
export const DEMO_USER = { email: 'admin@aha.demo', password: 'demo1234' }
const KEY = 'aha-demo-session'

interface Auth { user: string | null; login: (email: string, password: string) => boolean; logout: () => void }
const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(() => sessionStorage.getItem(KEY))
  const login = (email: string, password: string) => {
    if (email.trim().toLowerCase() === DEMO_USER.email && password === DEMO_USER.password) {
      sessionStorage.setItem(KEY, email)
      setUser(email)
      return true
    }
    return false
  }
  const logout = () => {
    sessionStorage.removeItem(KEY)
    setUser(null)
  }
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth outside AuthProvider')
  return v
}
