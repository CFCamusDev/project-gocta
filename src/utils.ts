export const slugify = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
export const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
export const formatDate = (value?: string) => value ? new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(value)) : 'Sin fecha'
export const readingTime = (markdown: string) => Math.max(1, Math.ceil(markdown.trim().split(/\s+/).length / 200))

export const modules = ['base_datos', 'notificaciones', 'citas', 'autenticacion', 'infraestructura']
