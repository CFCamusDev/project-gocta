import { Router } from 'express'
import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { asyncHandler, notFound } from '../lib/errors'
import { contactSchema, publicPostsQuery } from '../lib/schemas'
import { serializeCategory, serializePost } from '../lib/serializers'

export const publicRouter = Router()

// Blog público: únicamente artículos PUBLISHED.
publicRouter.get('/blog/posts', asyncHandler(async (req, res) => {
  const { q, category, order, page, limit } = publicPostsQuery.parse(req.query)
  const where: Prisma.PostWhereInput = { status: 'PUBLISHED' }
  if (category && category !== 'Todas') where.category = { OR: [{ name: category }, { slug: category }] }
  if (q) where.OR = [{ title: { contains: q } }, { excerpt: { contains: q } }, { contentMarkdown: { contains: q } }, { author: { contains: q } }]
  const [total, posts] = await prisma.$transaction([
    prisma.post.count({ where }),
    prisma.post.findMany({ where, include: { category: true }, orderBy: { publishedAt: order === 'new' ? 'desc' : 'asc' }, skip: (page - 1) * limit, take: limit }),
  ])
  res.json({ data: posts.map(serializePost), meta: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } })
}))

publicRouter.get('/blog/posts/:slug', asyncHandler(async (req, res) => {
  const post = await prisma.post.findFirst({ where: { slug: String(req.params.slug), status: 'PUBLISHED' }, include: { category: true } })
  if (!post) throw notFound('Artículo')
  const related = await prisma.post.findMany({ where: { status: 'PUBLISHED', categoryId: post.categoryId, id: { not: post.id } }, include: { category: true }, orderBy: { publishedAt: 'desc' }, take: 2 })
  res.json({ data: serializePost(post), related: related.map(serializePost) })
}))

publicRouter.get('/blog/categories', asyncHandler(async (_req, res) => {
  const categories = await prisma.category.findMany({ orderBy: { id: 'asc' }, include: { _count: { select: { posts: { where: { status: 'PUBLISHED' } } } } } })
  res.json({ data: categories.map(serializeCategory) })
}))

publicRouter.get('/site-settings', asyncHandler(async (_req, res) => {
  const settings = await prisma.siteSettings.findUnique({ where: { id: 1 } })
  if (!settings) throw notFound('Configuración')
  res.json({ data: settings })
}))

publicRouter.post('/contact-messages', asyncHandler(async (req, res) => {
  const data = contactSchema.parse(req.body)
  const message = await prisma.contactMessage.create({ data })
  res.status(201).json({ data: { id: message.id, createdAt: message.createdAt } })
}))
