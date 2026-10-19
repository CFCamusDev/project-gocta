import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { seedSite } from '../data/seed'
import { api, errorMessage, setUnauthorizedHandler, tokenStore, type AuthUser, type CardAction } from '../services/api'
import type { AppData, BlogPost, Category, ContactMessage, Incident, KnowledgeCard, SiteSettings } from '../types'

/**
 * Estado compartido de la aplicación. Toda la información de negocio proviene del API REST;
 * localStorage solo conserva el token de sesión administrativa.
 */
interface DataContextValue extends AppData {
  siteLoaded: boolean
  publicError: string | null
  adminLoading: boolean
  adminError: string | null
  user: AuthUser | null
  authChecked: boolean
  isAuthenticated: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  reloadPublic: () => Promise<void>
  reloadAdmin: () => Promise<void>
  updateSite: (site: SiteSettings) => Promise<void>
  savePost: (post: BlogPost) => Promise<BlogPost>
  publishPost: (id: string, publish: boolean) => Promise<void>
  deletePost: (id: string) => Promise<void>
  saveCategory: (category: Category) => Promise<void>
  deleteCategory: (id: string) => Promise<void>
  saveIncident: (incident: Incident, originalId?: string) => Promise<void>
  deleteIncident: (id: string) => Promise<void>
  saveCard: (card: KnowledgeCard, originalId?: string) => Promise<void>
  cardAction: (id: string, action: CardAction) => Promise<void>
  deleteCard: (id: string) => Promise<void>
  addMessage: (message: Omit<ContactMessage, 'id' | 'createdAt'>) => Promise<void>
  exportBackup: () => Promise<void>
  importBackup: (file: File) => Promise<void>
  resetDemo: () => Promise<void>
}

const DataContext = createContext<DataContextValue | null>(null)

const emptyAdmin = { posts: [] as BlogPost[], incidents: [] as Incident[], cards: [] as KnowledgeCard[], alerts: [] as AppData['alerts'], messages: [] as ContactMessage[] }

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [site, setSite] = useState<SiteSettings>(seedSite)
  const [siteLoaded, setSiteLoaded] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [publicError, setPublicError] = useState<string | null>(null)
  const [admin, setAdmin] = useState(emptyAdmin)
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminError, setAdminError] = useState<string | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)

  const logout = useCallback(() => { tokenStore.clear(); setUser(null); setAdmin(emptyAdmin) }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => { logout(); toast.error('La sesión expiró. Inicie sesión nuevamente.') })
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const reloadPublic = useCallback(async () => {
    try {
      const [siteData, categoryData] = await Promise.all([api.getSite(), api.getPublicCategories()])
      setSite(siteData); setCategories(categoryData); setPublicError(null)
    } catch (error) {
      setPublicError(errorMessage(error))
    } finally { setSiteLoaded(true) }
  }, [])

  const reloadAdmin = useCallback(async () => {
    setAdminLoading(true)
    try {
      const [posts, categoryData, incidents, cards, alerts, messages] = await Promise.all([
        api.getPosts(), api.getCategories(), api.getIncidents(), api.getCards(), api.getAlerts(), api.getMessages(),
      ])
      setAdmin({ posts, incidents, cards, alerts, messages }); setCategories(categoryData); setAdminError(null)
    } catch (error) {
      setAdminError(errorMessage(error))
    } finally { setAdminLoading(false) }
  }, [])

  useEffect(() => { void reloadPublic() }, [reloadPublic])

  // Valida el token almacenado al iniciar.
  useEffect(() => {
    if (!tokenStore.get()) { setAuthChecked(true); return }
    api.me().then(setUser).catch(() => tokenStore.clear()).finally(() => setAuthChecked(true))
  }, [])

  useEffect(() => { if (user) void reloadAdmin() }, [user, reloadAdmin])

  const login = useCallback(async (username: string, password: string) => {
    const result = await api.login(username, password)
    tokenStore.set(result.token); setUser(result.user)
  }, [])

  const refreshCategories = useCallback(async () => { setCategories(user ? await api.getCategories() : await api.getPublicCategories()) }, [user])

  const updateSite = useCallback(async (value: SiteSettings) => { setSite(await api.updateSite(value)) }, [])

  const savePost = useCallback(async (post: BlogPost) => {
    const exists = admin.posts.some((p) => p.id === post.id)
    const saved = exists ? await api.updatePost(post) : await api.createPost(post)
    setAdmin((d) => ({ ...d, posts: exists ? d.posts.map((p) => p.id === saved.id ? saved : p) : [saved, ...d.posts] }))
    void refreshCategories()
    return saved
  }, [admin.posts, refreshCategories])

  const publishPost = useCallback(async (id: string, publish: boolean) => {
    const saved = publish ? await api.publishPost(id) : await api.unpublishPost(id)
    setAdmin((d) => ({ ...d, posts: d.posts.map((p) => p.id === saved.id ? saved : p) }))
  }, [])

  const deletePost = useCallback(async (id: string) => {
    await api.deletePost(id)
    setAdmin((d) => ({ ...d, posts: d.posts.filter((p) => p.id !== id) }))
    void refreshCategories()
  }, [refreshCategories])

  const saveCategory = useCallback(async (category: Category) => {
    const exists = categories.some((c) => c.id === category.id)
    if (exists) await api.updateCategory(category.id, category.name)
    else await api.createCategory(category.name)
    await refreshCategories()
    // Al renombrar, los artículos muestran el nuevo nombre de la categoría.
    if (exists) { const posts = await api.getPosts(); setAdmin((d) => ({ ...d, posts })) }
  }, [categories, refreshCategories])

  const deleteCategory = useCallback(async (id: string) => { await api.deleteCategory(id); await refreshCategories() }, [refreshCategories])

  const saveIncident = useCallback(async (incident: Incident, originalId?: string) => {
    const saved = originalId ? await api.updateIncident(originalId, incident) : await api.createIncident(incident)
    setAdmin((d) => ({
      ...d,
      incidents: originalId ? d.incidents.map((i) => i.id === originalId ? saved : i) : [saved, ...d.incidents],
      cards: originalId && originalId !== saved.id ? d.cards.map((c) => c.incidentId === originalId ? { ...c, incidentId: saved.id } : c) : d.cards,
    }))
  }, [])

  const deleteIncident = useCallback(async (id: string) => {
    await api.deleteIncident(id)
    setAdmin((d) => ({ ...d, incidents: d.incidents.filter((i) => i.id !== id), cards: d.cards.filter((c) => c.incidentId !== id) }))
  }, [])

  const saveCard = useCallback(async (card: KnowledgeCard, originalId?: string) => {
    const saved = originalId ? await api.updateCard(originalId, card) : await api.createCard(card)
    setAdmin((d) => ({ ...d, cards: originalId ? d.cards.map((c) => c.id === originalId ? saved : c) : [saved, ...d.cards] }))
  }, [])

  const cardAction = useCallback(async (id: string, action: CardAction) => {
    const saved = await api.cardAction(id, action)
    setAdmin((d) => ({ ...d, cards: d.cards.map((c) => c.id === id ? saved : c) }))
  }, [])

  const deleteCard = useCallback(async (id: string) => {
    await api.deleteCard(id)
    setAdmin((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id) }))
  }, [])

  const addMessage = useCallback(async (message: Omit<ContactMessage, 'id' | 'createdAt'>) => {
    await api.sendContact(message)
    if (user) { const messages = await api.getMessages(); setAdmin((d) => ({ ...d, messages })) }
  }, [user])

  const exportBackup = useCallback(async () => {
    const backup = await api.exportBackup()
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a'); link.href = url; link.download = `gocta-respaldo-${new Date().toISOString().slice(0, 10)}.json`; link.click()
    URL.revokeObjectURL(url); toast.success('Respaldo exportado')
  }, [])

  const importBackup = useCallback(async (file: File) => {
    let parsed: unknown
    try { parsed = JSON.parse(await file.text()) } catch { throw new Error('El archivo no es un JSON válido.') }
    await api.importBackup(parsed)
    await Promise.all([reloadAdmin(), reloadPublic()])
    toast.success('Respaldo importado correctamente')
  }, [reloadAdmin, reloadPublic])

  const resetDemo = useCallback(async () => {
    await api.resetDemo()
    await Promise.all([reloadAdmin(), reloadPublic()])
    toast.success('Datos demostrativos restablecidos')
  }, [reloadAdmin, reloadPublic])

  const value = useMemo<DataContextValue>(() => ({
    site, categories, ...admin, siteLoaded, publicError, adminLoading, adminError, user, authChecked, isAuthenticated: Boolean(user),
    login, logout, reloadPublic, reloadAdmin, updateSite, savePost, publishPost, deletePost, saveCategory, deleteCategory,
    saveIncident, deleteIncident, saveCard, cardAction, deleteCard, addMessage, exportBackup, importBackup, resetDemo,
  }), [site, categories, admin, siteLoaded, publicError, adminLoading, adminError, user, authChecked, login, logout, reloadPublic, reloadAdmin, updateSite, savePost, publishPost, deletePost, saveCategory, deleteCategory, saveIncident, deleteIncident, saveCard, cardAction, deleteCard, addMessage, exportBackup, importBackup, resetDemo])
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

// El hook comparte archivo con el provider para mantener la API de datos cohesionada.
// eslint-disable-next-line react-refresh/only-export-components
export const useData = () => {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData debe usarse dentro de DataProvider')
  return value
}
