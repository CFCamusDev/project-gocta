import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, readerTokenStore } from '../services/api'
import type { Reader } from '../types'

/** Sesión del lector del blog, compartida entre la cabecera y la sección de comentarios. */
interface ReaderContextValue {
  reader: Reader | null
  ready: boolean
  login: (email: string, password: string) => Promise<Reader>
  register: (name: string, email: string, password: string) => Promise<Reader>
  logout: () => void
  authOpen: 'login' | 'register' | null
  openAuth: (mode?: 'login' | 'register') => void
  closeAuth: () => void
}

const ReaderContext = createContext<ReaderContextValue | null>(null)

export function ReaderProvider({ children }: { children: React.ReactNode }) {
  const [reader, setReader] = useState<Reader | null>(null)
  const [ready, setReady] = useState(false)
  const [authOpen, setAuthOpen] = useState<'login' | 'register' | null>(null)

  useEffect(() => {
    if (!readerTokenStore.get()) { setReady(true); return }
    api.readerMe().then(setReader).catch(() => readerTokenStore.clear()).finally(() => setReady(true))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.readerLogin({ email, password })
    readerTokenStore.set(result.token); setReader(result.reader)
    return result.reader
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    const result = await api.readerRegister({ name, email, password })
    readerTokenStore.set(result.token); setReader(result.reader)
    return result.reader
  }, [])

  const logout = useCallback(() => { readerTokenStore.clear(); setReader(null) }, [])
  const openAuth = useCallback((mode: 'login' | 'register' = 'login') => setAuthOpen(mode), [])
  const closeAuth = useCallback(() => setAuthOpen(null), [])

  const value = useMemo(() => ({ reader, ready, login, register, logout, authOpen, openAuth, closeAuth }), [reader, ready, login, register, logout, authOpen, openAuth, closeAuth])
  return <ReaderContext.Provider value={value}>{children}</ReaderContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useReader = () => {
  const value = useContext(ReaderContext)
  if (!value) throw new Error('useReader debe usarse dentro de ReaderProvider')
  return value
}
