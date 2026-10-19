import bcrypt from 'bcryptjs'
import type { PrismaClient } from '@prisma/client'
import { slugify } from '../lib/slug'
import { seedAlerts, seedCards, seedCategories, seedIncidents, seedPosts, seedSite } from './data'

const DEMO_KEY = 'demo-content-v1'

type Log = (message: string) => void

/**
 * Seeder idempotente.
 * - El usuario administrador y la configuración de la landing se aseguran siempre (upsert sin sobrescribir cambios).
 * - El contenido demostrativo se inserta mediante upsert una sola vez (marca SeedState), de modo que
 *   los registros eliminados por la administración no reaparecen al reiniciar los contenedores.
 * - `force` reinserta el contenido demostrativo (usado por "Restablecer demo").
 */
export async function runSeed(prisma: PrismaClient, options: { force?: boolean; log?: Log } = {}) {
  const log: Log = options.log ?? ((m) => console.log(`[seed] ${m}`))

  const username = process.env.ADMIN_USERNAME ?? 'admin'
  const password = process.env.ADMIN_PASSWORD ?? 'gocta2026'
  if (!process.env.ADMIN_PASSWORD) log('ADMIN_PASSWORD no definido: se usa la credencial DEMOSTRATIVA "gocta2026".')
  const existing = await prisma.user.findUnique({ where: { username } })
  if (!existing) {
    await prisma.user.create({ data: { username, name: process.env.ADMIN_NAME ?? 'Administrador GOCTA', passwordHash: await bcrypt.hash(password, 12), role: 'ADMIN' } })
    log(`Usuario administrador "${username}" creado.`)
  } else log(`Usuario administrador "${username}" ya existe (contraseña no modificada).`)

  await prisma.siteSettings.upsert({ where: { id: 1 }, update: options.force ? seedSite : {}, create: { id: 1, ...seedSite } })
  log('Configuración de la landing asegurada.')

  const applied = await prisma.seedState.findUnique({ where: { key: DEMO_KEY } })
  if (applied && !options.force) {
    log('Contenido demostrativo ya aplicado previamente: sin cambios.')
    return
  }

  for (const category of seedCategories) {
    await prisma.category.upsert({ where: { name: category.name }, update: {}, create: { name: category.name, slug: slugify(category.name) } })
  }
  log(`${seedCategories.length} categorías aseguradas.`)

  for (const post of seedPosts) {
    const category = await prisma.category.findUniqueOrThrow({ where: { name: post.category } })
    const data = {
      title: post.title, excerpt: post.excerpt, categoryId: category.id, tags: post.tags, author: post.author,
      coverImage: post.coverImage, contentMarkdown: post.content, status: 'PUBLISHED' as const,
      createdAt: new Date(post.createdAt), publishedAt: post.publishedAt ? new Date(post.publishedAt) : null,
    }
    await prisma.post.upsert({ where: { slug: post.slug }, update: options.force ? data : {}, create: { slug: post.slug, ...data } })
  }
  log(`${seedPosts.length} artículos asegurados.`)

  for (const incident of seedIncidents) {
    const { seeded: _s, createdAt, status, ...rest } = incident
    const data = { ...rest, status: status === 'resolved' ? 'RESOLVED' as const : 'PENDING' as const, createdAt: new Date(createdAt) }
    await prisma.incident.upsert({ where: { id: incident.id }, update: options.force ? data : {}, create: data })
  }
  log(`${seedIncidents.length} incidentes (INC-01 a INC-07) asegurados.`)

  for (const card of seedCards) {
    const { seeded: _s, createdAt, validatedAt, status, ...rest } = card
    const data = { ...rest, status: status.toUpperCase() as 'APPROVED', createdAt: new Date(createdAt), validatedAt: validatedAt ? new Date(validatedAt) : null }
    await prisma.knowledgeCard.upsert({ where: { id: card.id }, update: options.force ? data : {}, create: data })
  }
  log(`${seedCards.length} tarjetas de conocimiento aseguradas.`)

  for (const alert of seedAlerts) {
    const data = { ...alert, level: alert.level.toUpperCase() as 'INFO', createdAt: new Date(alert.createdAt) }
    await prisma.alert.upsert({ where: { id: alert.id }, update: options.force ? data : {}, create: data })
  }
  log(`${seedAlerts.length} alertas demostrativas aseguradas.`)

  await prisma.seedState.upsert({ where: { key: DEMO_KEY }, update: { appliedAt: new Date() }, create: { key: DEMO_KEY } })
  log('Contenido demostrativo aplicado.')
}
