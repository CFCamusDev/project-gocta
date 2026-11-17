import type { Alert, BlogComment, BlogPost, CommentStatus, PublicComment, Reader, CardStatus, Category, ContactMessage, Incident, KnowledgeCard, RunbookEntry, SiteSettings } from '../types'

/** URL base del API. Vacía => rutas relativas (/api) atendidas por el proxy Nginx o el proxy de Vite. */
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

// Solo se guarda el token de sesión (no datos de negocio).
const TOKEN_KEY = 'gocta_admin_token'

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY) } catch { return null } },
  set: (token: string) => { try { localStorage.setItem(TOKEN_KEY, token) } catch { /* sesión solo en memoria */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY) } catch { /* ignorar */ } },
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message) }
}

// Sesión del lector del blog (independiente de la sesión administrativa).
const READER_TOKEN_KEY = 'gocta_reader_token'
export const readerTokenStore = {
  get: () => { try { return localStorage.getItem(READER_TOKEN_KEY) } catch { return null } },
  set: (token: string) => { try { localStorage.setItem(READER_TOKEN_KEY, token) } catch { /* solo en memoria */ } },
  clear: () => { try { localStorage.removeItem(READER_TOKEN_KEY) } catch { /* ignorar */ } },
}

let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (handler: (() => void) | null) => { onUnauthorized = handler }

const describeValidation = (details: unknown) => {
  const fieldErrors = (details as { fieldErrors?: Record<string, string[]> } | undefined)?.fieldErrors
  if (!fieldErrors) return ''
  return Object.entries(fieldErrors).map(([field, errors]) => `${field}: ${errors.join(', ')}`).join(' · ')
}

async function request<T>(path: string, options: RequestInit & { auth?: boolean; reader?: boolean } = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const token = tokenStore.get()
  if (options.auth && token) headers.set('Authorization', `Bearer ${token}`)
  const readerToken = readerTokenStore.get()
  if (options.reader && readerToken) headers.set('Authorization', `Bearer ${readerToken}`)
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'No fue posible conectar con el servidor. Verifique su conexión o el estado del API.')
  }
  if (response.status === 204) return undefined as T
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const error = payload?.error ?? {}
    if (response.status === 401 && options.auth) onUnauthorized?.()
    const detail = describeValidation(error.details)
    throw new ApiError(response.status, error.code ?? 'HTTP_ERROR', `${error.message ?? `Error HTTP ${response.status}`}${detail ? ` (${detail})` : ''}`, error.details)
  }
  return payload as T
}

const json = (body: unknown) => JSON.stringify(body)

// ---------- Mapeo DTO (API) ⇄ modelo de interfaz ----------
interface PostDto { id: number; title: string; slug: string; excerpt: string; category: string; categoryId: number; tags: string[]; author: string; coverImage: string; contentMarkdown: string; status: 'DRAFT' | 'PUBLISHED'; createdAt: string; updatedAt: string; publishedAt: string | null }
interface CategoryDto { id: number; name: string; slug: string; postCount?: number }
interface IncidentDto extends Omit<Incident, 'status'> { status: 'PENDING' | 'RESOLVED' }
interface CardDto extends Omit<KnowledgeCard, 'status' | 'validatedAt'> { status: Uppercase<CardStatus>; validatedAt: string | null; incident?: IncidentDto }
interface AlertDto extends Omit<Alert, 'level'> { level: 'INFO' | 'WARNING' | 'CRITICAL' }
interface MessageDto extends Omit<ContactMessage, 'id'> { id: number }

const toPost = (p: PostDto): BlogPost => ({
  id: String(p.id), title: p.title, slug: p.slug, excerpt: p.excerpt, category: p.category, tags: p.tags ?? [], author: p.author,
  coverImage: p.coverImage, content: p.contentMarkdown, status: p.status === 'PUBLISHED' ? 'published' : 'draft',
  createdAt: p.createdAt, updatedAt: p.updatedAt, publishedAt: p.publishedAt ?? undefined,
})
const fromPost = (p: BlogPost) => ({
  title: p.title, slug: p.slug || undefined, excerpt: p.excerpt, category: p.category, tags: p.tags, author: p.author,
  coverImage: p.coverImage, contentMarkdown: p.content, status: p.status === 'published' ? 'PUBLISHED' : 'DRAFT',
})
const toCategory = (c: CategoryDto): Category => ({ id: String(c.id), name: c.name, postCount: c.postCount })
const toIncident = (i: IncidentDto): Incident => ({ ...i, status: i.status === 'RESOLVED' ? 'resolved' : 'pending' })
const fromIncident = (i: Incident) => ({
  id: i.id, module: i.module, metricPattern: i.metricPattern, logPattern: i.logPattern, httpCode: i.httpCode, symptom: i.symptom,
  rootCause: i.rootCause, resolution: i.resolution, resolutionMinutes: i.resolutionMinutes, status: i.status.toUpperCase(),
})
const toCard = (c: CardDto): KnowledgeCard => ({ ...c, status: c.status.toLowerCase() as CardStatus, validatedAt: c.validatedAt ?? undefined })
const fromCard = (c: KnowledgeCard) => ({
  id: c.id, incidentId: c.incidentId, detectedPattern: c.detectedPattern, probableCause: c.probableCause,
  recommendedAction: c.recommendedAction, confidence: c.confidence, similarCases: c.similarCases,
})
const toAlert = (a: AlertDto): Alert => ({ ...a, level: a.level.toLowerCase() as Alert['level'] })
interface CommentDto { id: number; postId: number; post?: { id: number; title: string; slug: string } | null; readerId?: number | null; authorName: string; authorEmail: string; content: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; reviewedBy?: string | null; reviewedAt?: string | null; createdAt: string }
const toComment = (c: CommentDto): BlogComment => ({ ...c, id: String(c.id), postId: String(c.postId), post: c.post ? { ...c.post, id: String(c.post.id) } : null, status: c.status.toLowerCase() as CommentStatus })
const toMessage = (m: MessageDto): ContactMessage => ({ ...m, id: String(m.id) })

export interface PostQuery { q?: string; category?: string; order?: 'new' | 'old'; page?: number; limit?: number }
export interface Paginated<T> { data: T[]; meta: { total: number; page: number; limit: number; pages: number } }

const qs = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') search.set(k, String(v)) })
  const s = search.toString()
  return s ? `?${s}` : ''
}

export type CardAction = 'approve' | 'correct' | 'review' | 'reject'
export interface AuthUser { id: number; username: string; name: string; role: 'ADMIN' | 'EDITOR' }

export const api = {
  importIncidents: (rows: unknown[]) => request<{inserted:number; skipped:number}>('/api/admin/incidents/import', {method:'POST', auth:true, body:json(rows)}),
  health: () => request<{ status: string }>('/health'),

  // ----- Público -----
  getSite: async () => (await request<{ data: SiteSettings }>('/api/site-settings')).data,
  getPublicCategories: async () => (await request<{ data: CategoryDto[] }>('/api/blog/categories')).data.map(toCategory),
  getPublicPosts: async (query: PostQuery = {}): Promise<Paginated<BlogPost>> => {
    const res = await request<Paginated<PostDto>>(`/api/blog/posts${qs({ ...query })}`)
    return { data: res.data.map(toPost), meta: res.meta }
  },
  getPublicPost: async (slug: string) => {
    const res = await request<{ data: PostDto; related: PostDto[] }>(`/api/blog/posts/${encodeURIComponent(slug)}`)
    return { post: toPost(res.data), related: res.related.map(toPost) }
  },
  sendContact: (message: { name: string; email: string; message: string }) => request('/api/contact-messages', { method: 'POST', body: json(message) }),

  // ----- Comentarios y lectores -----
  getComments: async (slug: string): Promise<PublicComment[]> =>
    (await request<{ data: Array<Omit<PublicComment, 'id'> & { id: number }> }>(`/api/blog/posts/${encodeURIComponent(slug)}/comments`)).data.map((c) => ({ ...c, id: String(c.id) })),
  sendComment: (slug: string, body: { content: string; authorName?: string; authorEmail?: string; website?: string }, asReader: boolean) =>
    request<{ data: { id: number; status: string; message: string } }>(`/api/blog/posts/${encodeURIComponent(slug)}/comments`, { method: 'POST', reader: asReader, body: json(body) }),
  readerRegister: async (body: { name: string; email: string; password: string }) => (await request<{ data: { token: string; reader: Reader } }>('/api/readers/register', { method: 'POST', body: json(body) })).data,
  readerLogin: async (body: { email: string; password: string }) => (await request<{ data: { token: string; reader: Reader } }>('/api/readers/login', { method: 'POST', body: json(body) })).data,
  readerMe: async () => (await request<{ data: Reader }>('/api/readers/me', { reader: true })).data,

  // ----- Autenticación -----
  login: async (username: string, password: string) => (await request<{ data: { token: string; user: AuthUser } }>('/api/auth/login', { method: 'POST', body: json({ username, password }) })).data,
  me: async () => (await request<{ data: AuthUser }>('/api/auth/me', { auth: true })).data,

  // ----- Administración: blog y contenido -----
  getPosts: async () => (await request<{ data: PostDto[] }>('/api/admin/posts', { auth: true })).data.map(toPost),
  createPost: async (post: BlogPost) => toPost((await request<{ data: PostDto }>('/api/admin/posts', { method: 'POST', auth: true, body: json(fromPost(post)) })).data),
  updatePost: async (post: BlogPost) => toPost((await request<{ data: PostDto }>(`/api/admin/posts/${post.id}`, { method: 'PUT', auth: true, body: json(fromPost(post)) })).data),
  publishPost: async (id: string) => toPost((await request<{ data: PostDto }>(`/api/admin/posts/${id}/publish`, { method: 'POST', auth: true })).data),
  unpublishPost: async (id: string) => toPost((await request<{ data: PostDto }>(`/api/admin/posts/${id}/unpublish`, { method: 'POST', auth: true })).data),
  deletePost: (id: string) => request<void>(`/api/admin/posts/${id}`, { method: 'DELETE', auth: true }),

  getCategories: async () => (await request<{ data: CategoryDto[] }>('/api/admin/categories', { auth: true })).data.map(toCategory),
  createCategory: async (name: string) => toCategory((await request<{ data: CategoryDto }>('/api/admin/categories', { method: 'POST', auth: true, body: json({ name }) })).data),
  updateCategory: async (id: string, name: string) => toCategory((await request<{ data: CategoryDto }>(`/api/admin/categories/${id}`, { method: 'PUT', auth: true, body: json({ name }) })).data),
  deleteCategory: (id: string) => request<void>(`/api/admin/categories/${id}`, { method: 'DELETE', auth: true }),

  updateSite: async (site: SiteSettings) => {
    const { brand, heroEyebrow, heroTitle, heroSubtitle, aboutTitle, aboutBody, projectTitle, projectBody, contactEmail, heroImage } = site
    return (await request<{ data: SiteSettings }>('/api/admin/site-settings', { method: 'PUT', auth: true, body: json({ brand, heroEyebrow, heroTitle, heroSubtitle, aboutTitle, aboutBody, projectTitle, projectBody, contactEmail, heroImage }) })).data
  },
  getMessages: async () => (await request<{ data: MessageDto[] }>('/api/admin/contact-messages', { auth: true })).data.map(toMessage),

  // ----- Administración: SGC -----
  getIncidents: async () => (await request<{ data: IncidentDto[] }>('/api/admin/incidents', { auth: true })).data.map(toIncident),
  createIncident: async (incident: Incident) => toIncident((await request<{ data: IncidentDto }>('/api/admin/incidents', { method: 'POST', auth: true, body: json(fromIncident(incident)) })).data),
  updateIncident: async (originalId: string, incident: Incident) => toIncident((await request<{ data: IncidentDto }>(`/api/admin/incidents/${encodeURIComponent(originalId)}`, { method: 'PUT', auth: true, body: json(fromIncident(incident)) })).data),
  deleteIncident: (id: string) => request<void>(`/api/admin/incidents/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),

  getCards: async () => (await request<{ data: CardDto[] }>('/api/admin/knowledge-cards', { auth: true })).data.map(toCard),
  createCard: async (card: KnowledgeCard) => toCard((await request<{ data: CardDto }>('/api/admin/knowledge-cards', { method: 'POST', auth: true, body: json(fromCard(card)) })).data),
  updateCard: async (originalId: string, card: KnowledgeCard) => toCard((await request<{ data: CardDto }>(`/api/admin/knowledge-cards/${encodeURIComponent(originalId)}`, { method: 'PUT', auth: true, body: json(fromCard(card)) })).data),
  cardAction: async (id: string, action: CardAction) => toCard((await request<{ data: CardDto }>(`/api/admin/knowledge-cards/${encodeURIComponent(id)}/${action}`, { method: 'POST', auth: true })).data),
  deleteCard: (id: string) => request<void>(`/api/admin/knowledge-cards/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),

  getRunbook: async (params: { q?: string; module?: string }): Promise<RunbookEntry[]> =>
    (await request<{ data: CardDto[] }>(`/api/admin/runbook${qs(params)}`, { auth: true })).data.map((c) => ({ ...toCard(c), incident: c.incident ? toIncident(c.incident) : undefined })),
  getAlerts: async () => (await request<{ data: AlertDto[] }>('/api/admin/alerts', { auth: true })).data.map(toAlert),

  // ----- Moderación de comentarios -----
  getAdminComments: async (status?: CommentStatus) => (await request<{ data: CommentDto[] }>(`/api/admin/comments${qs({ status: status?.toUpperCase() })}`, { auth: true })).data.map(toComment),
  commentAction: async (id: string, action: 'approve' | 'reject' | 'pending') => toComment((await request<{ data: CommentDto }>(`/api/admin/comments/${id}/${action}`, { method: 'POST', auth: true })).data),
  deleteComment: (id: string) => request<void>(`/api/admin/comments/${id}`, { method: 'DELETE', auth: true }),

  // ----- Respaldo -----
  exportBackup: () => request<unknown>('/api/admin/backup/export', { auth: true }),
  importBackup: (backup: unknown) => request<{ data: { imported: Record<string, number> } }>('/api/admin/backup/import', { method: 'POST', auth: true, body: json(backup) }),
  resetDemo: () => request('/api/admin/backup/reset', { method: 'POST', auth: true }),
}

export const errorMessage = (error: unknown, fallback = 'Ocurrió un error inesperado') => error instanceof Error ? error.message : fallback
