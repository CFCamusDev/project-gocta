import { z } from 'zod'

const trimmed = (max: number) => z.string().trim().max(max)
const url = z.string().trim().max(1000).refine((v) => v === '' || /^https?:\/\//i.test(v) || v.startsWith('/'), 'Debe ser una URL http(s) o una ruta relativa')

export const idParam = z.object({ id: z.coerce.number().int().positive() })
export const codeParam = z.object({ id: z.string().trim().min(1).max(40) })

export const loginSchema = z.object({ username: trimmed(60).min(1), password: z.string().min(1).max(200) })

export const publicPostsQuery = z.object({
  q: trimmed(200).optional(),
  category: trimmed(140).optional(),
  order: z.enum(['new', 'old']).default('new'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(6),
})

export const adminPostsQuery = z.object({
  q: trimmed(200).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
})

export const postSchema = z.object({
  title: trimmed(200).min(1, 'El título es obligatorio'),
  slug: trimmed(220).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug inválido: use minúsculas, números y guiones').optional(),
  excerpt: trimmed(2000).default(''),
  category: trimmed(120).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  tags: z.array(trimmed(60).min(1)).max(30).default([]),
  author: trimmed(120).default('Equipo del proyecto GOCTA'),
  coverImage: url.default(''),
  contentMarkdown: z.string().min(1, 'El contenido es obligatorio').max(500_000),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
}).refine((v) => v.category || v.categoryId, { message: 'La categoría es obligatoria', path: ['category'] })

export const categorySchema = z.object({ name: trimmed(120).min(1, 'El nombre es obligatorio') })

export const siteSettingsSchema = z.object({
  brand: trimmed(60).min(1), heroEyebrow: trimmed(200), heroTitle: trimmed(300).min(1), heroSubtitle: trimmed(5000),
  aboutTitle: trimmed(300), aboutBody: trimmed(10000), projectTitle: trimmed(300), projectBody: trimmed(10000),
  contactEmail: z.string().trim().email().max(200), heroImage: url,
})

export const contactSchema = z.object({
  name: trimmed(120).min(1, 'El nombre es obligatorio'),
  email: z.string().trim().email('Correo inválido').max(200),
  message: trimmed(5000).min(1, 'El mensaje es obligatorio'),
})

const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,40}$/, 'Identificador inválido (A-Z, 0-9, guiones)')

export const incidentSchema = z.object({
  id: code,
  module: trimmed(60).min(1),
  metricPattern: trimmed(5000).default(''),
  logPattern: trimmed(5000).default(''),
  httpCode: trimmed(10).default(''),
  symptom: trimmed(5000).min(1, 'El síntoma es obligatorio'),
  rootCause: trimmed(5000).min(1, 'La causa raíz es obligatoria'),
  resolution: trimmed(5000).min(1, 'La resolución es obligatoria'),
  resolutionMinutes: z.coerce.number().int().min(0).max(100000).default(0),
  status: z.enum(['PENDING', 'RESOLVED']).default('PENDING'),
})

export const cardSchema = z.object({
  id: code,
  incidentId: z.string().trim().min(1).max(40),
  detectedPattern: trimmed(5000).default(''),
  probableCause: trimmed(5000).default(''),
  recommendedAction: trimmed(5000).default(''),
  confidence: z.coerce.number().min(0).max(1).default(0.5),
  similarCases: z.coerce.number().int().min(0).max(100000).default(0),
})

export const cardActionParam = z.object({ id: z.string().trim().min(1).max(40), action: z.enum(['approve', 'correct', 'review', 'reject']) })

export const runbookQuery = z.object({ q: trimmed(200).optional(), module: trimmed(60).optional() })
