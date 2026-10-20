import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError } from '../lib/errors'
import { serializePost } from '../lib/serializers'
import { cardSchema, contactSchema, incidentSchema, siteSettingsSchema } from '../lib/schemas'
import { slugify } from '../lib/slug'
import { requireRole } from '../middleware/auth'
import { runSeed } from '../seed/runSeed'

export const adminBackupRouter = Router()

// Respaldo: solo contenido de negocio. Nunca incluye usuarios ni contraseñas.
adminBackupRouter.get('/backup/export', asyncHandler(async (_req, res) => {
  const [siteSettings, categories, posts, incidents, knowledgeCards, alerts, contactMessages] = await Promise.all([
    prisma.siteSettings.findUnique({ where: { id: 1 } }),
    prisma.category.findMany({ orderBy: { id: 'asc' } }),
    prisma.post.findMany({ include: { category: true }, orderBy: { id: 'asc' } }),
    prisma.incident.findMany({ orderBy: { id: 'asc' } }),
    prisma.knowledgeCard.findMany({ orderBy: { id: 'asc' } }),
    prisma.alert.findMany({ orderBy: { id: 'asc' } }),
    prisma.contactMessage.findMany({ orderBy: { id: 'asc' } }),
  ])
  res.setHeader('Content-Disposition', `attachment; filename="gocta-respaldo-${new Date().toISOString().slice(0, 10)}.json"`)
  res.json({
    version: 1, exportedAt: new Date().toISOString(), siteSettings,
    categories: categories.map((c) => ({ name: c.name })),
    posts: posts.map((p) => { const { id: _id, categoryId: _c, ...rest } = serializePost(p); return rest }),
    incidents, knowledgeCards, alerts, contactMessages,
  })
}))

const optionalDate = z.union([z.string(), z.date()]).nullish().transform((v) => (v ? new Date(v) : null))
  .refine((v) => v === null || !Number.isNaN(v.getTime()), 'Fecha inválida')

const backupSchema = z.object({
  siteSettings: siteSettingsSchema,
  categories: z.array(z.object({ name: z.string().trim().min(1).max(120) })).max(500),
  posts: z.array(z.object({
    title: z.string().trim().min(1).max(200), slug: z.string().trim().min(1).max(220), excerpt: z.string().max(2000).default(''),
    category: z.string().trim().min(1).max(120), tags: z.array(z.string().max(60)).max(30).default([]),
    author: z.string().max(120).default(''), coverImage: z.string().max(1000).default(''),
    contentMarkdown: z.string().min(1).max(500_000), status: z.enum(['DRAFT', 'PUBLISHED']),
    createdAt: optionalDate, publishedAt: optionalDate,
  })).max(5000),
  incidents: z.array(incidentSchema.extend({ createdAt: optionalDate })).max(5000),
  knowledgeCards: z.array(cardSchema.extend({
    status: z.enum(['PROPOSAL', 'REVIEW', 'APPROVED', 'CORRECTED', 'REJECTED']), validator: z.string().max(120).default(''),
    validatedAt: optionalDate, createdAt: optionalDate,
  })).max(5000),
  alerts: z.array(z.object({
    id: z.string().trim().min(1).max(40), level: z.enum(['INFO', 'WARNING', 'CRITICAL']), title: z.string().max(200),
    detail: z.string().max(5000), active: z.boolean().default(true), createdAt: optionalDate,
  })).max(1000),
  contactMessages: z.array(contactSchema.extend({ createdAt: optionalDate })).max(10000),
})

type Rec = Record<string, unknown>
const up = (value: unknown) => typeof value === 'string' ? value.toUpperCase() : value

/** Acepta el formato de exportación de la API y el formato heredado de localStorage (versión sin backend). */
const normalizeBackup = (raw: unknown) => {
  if (!raw || typeof raw !== 'object') throw new HttpError(400, 'INVALID_BACKUP', 'El archivo no tiene una estructura de respaldo válida')
  const data = raw as Rec
  if ('site' in data && Array.isArray(data.posts) && !('siteSettings' in data)) {
    const site = data.site as Rec
    return {
      siteSettings: site,
      categories: data.categories,
      posts: (data.posts as Rec[]).map((p) => ({ ...p, contentMarkdown: p.content, status: up(p.status) })),
      incidents: (data.incidents as Rec[] ?? []).map((i) => ({ ...i, status: up(i.status) })),
      knowledgeCards: (data.cards as Rec[] ?? []).map((c) => ({ ...c, status: up(c.status) })),
      alerts: (data.alerts as Rec[] ?? []).map((a) => ({ ...a, level: up(a.level) })),
      contactMessages: data.messages ?? [],
    }
  }
  return data
}

adminBackupRouter.post('/backup/import', requireRole('ADMIN'), asyncHandler(async (req, res) => {
  const backup = backupSchema.parse(normalizeBackup(req.body))
  const categoryNames = new Set([...backup.categories.map((c) => c.name), ...backup.posts.map((p) => p.category)])
  const incidentIds = new Set(backup.incidents.map((i) => i.id))
  const orphan = backup.knowledgeCards.find((c) => !incidentIds.has(c.incidentId))
  if (orphan) throw new HttpError(400, 'INVALID_BACKUP', `La tarjeta ${orphan.id} referencia un incidente inexistente (${orphan.incidentId})`)

  await prisma.$transaction(async (tx) => {
    await tx.comment.deleteMany(); await tx.knowledgeCard.deleteMany(); await tx.incident.deleteMany(); await tx.post.deleteMany(); await tx.category.deleteMany()
    await tx.alert.deleteMany(); await tx.contactMessage.deleteMany()
    await tx.siteSettings.upsert({ where: { id: 1 }, update: backup.siteSettings, create: { id: 1, ...backup.siteSettings } })
    const categoryIds = new Map<string, number>()
    for (const name of categoryNames) {
      const created = await tx.category.create({ data: { name, slug: slugify(name) || `categoria-${categoryIds.size + 1}` } })
      categoryIds.set(name, created.id)
    }
    for (const { category, createdAt, publishedAt, ...post } of backup.posts) {
      await tx.post.create({ data: { ...post, categoryId: categoryIds.get(category)!, createdAt: createdAt ?? undefined, publishedAt: publishedAt ?? (post.status === 'PUBLISHED' ? new Date() : null) } })
    }
    for (const { createdAt, ...incident } of backup.incidents) await tx.incident.create({ data: { ...incident, createdAt: createdAt ?? undefined } })
    for (const { createdAt, ...card } of backup.knowledgeCards) await tx.knowledgeCard.create({ data: { ...card, createdAt: createdAt ?? undefined } })
    for (const { createdAt, ...alert } of backup.alerts) await tx.alert.create({ data: { ...alert, createdAt: createdAt ?? undefined } })
    for (const { createdAt, ...message } of backup.contactMessages) await tx.contactMessage.create({ data: { ...message, createdAt: createdAt ?? undefined } })
  }, { timeout: 60_000 })

  res.json({ data: { imported: { categories: categoryNames.size, posts: backup.posts.length, incidents: backup.incidents.length, knowledgeCards: backup.knowledgeCards.length, alerts: backup.alerts.length, contactMessages: backup.contactMessages.length } } })
}))

// Restablece el contenido demostrativo inicial (elimina cambios de negocio, conserva usuarios).
adminBackupRouter.post('/backup/reset', requireRole('ADMIN'), asyncHandler(async (_req, res) => {
  await prisma.$transaction([
    prisma.comment.deleteMany(), prisma.knowledgeCard.deleteMany(), prisma.incident.deleteMany(), prisma.post.deleteMany(), prisma.category.deleteMany(),
    prisma.alert.deleteMany(), prisma.contactMessage.deleteMany(),
  ])
  await runSeed(prisma, { force: true, log: () => undefined })
  res.json({ data: { reset: true } })
}))
