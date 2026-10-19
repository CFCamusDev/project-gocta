import { Router } from 'express'
import type { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError, notFound } from '../lib/errors'
import { adminPostsQuery, categorySchema, idParam, postSchema, siteSettingsSchema } from '../lib/schemas'
import { serializeCategory, serializePost } from '../lib/serializers'
import { slugify } from '../lib/slug'

export const adminBlogRouter = Router()

const resolveCategoryId = async (input: { category?: string; categoryId?: number }) => {
  const category = input.categoryId
    ? await prisma.category.findUnique({ where: { id: input.categoryId } })
    : await prisma.category.findUnique({ where: { name: input.category! } })
  if (!category) throw new HttpError(400, 'INVALID_CATEGORY', 'La categoría indicada no existe')
  return category.id
}

const ensureSlug = (slug: string | undefined, title: string) => {
  const value = slug || slugify(title)
  if (!value) throw new HttpError(400, 'INVALID_SLUG', 'No fue posible generar un slug válido')
  return value
}

// ---------- Artículos ----------
adminBlogRouter.get('/posts', asyncHandler(async (req, res) => {
  const { q, status } = adminPostsQuery.parse(req.query)
  const where: Prisma.PostWhereInput = {}
  if (status) where.status = status
  if (q) where.OR = [{ title: { contains: q } }, { author: { contains: q } }]
  const posts = await prisma.post.findMany({ where, include: { category: true }, orderBy: { updatedAt: 'desc' } })
  res.json({ data: posts.map(serializePost) })
}))

adminBlogRouter.get('/posts/:id', asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params)
  const post = await prisma.post.findUnique({ where: { id }, include: { category: true } })
  if (!post) throw notFound('Artículo')
  res.json({ data: serializePost(post) })
}))

adminBlogRouter.post('/posts', asyncHandler(async (req, res) => {
  const input = postSchema.parse(req.body)
  const post = await prisma.post.create({
    data: {
      title: input.title, slug: ensureSlug(input.slug, input.title), excerpt: input.excerpt, categoryId: await resolveCategoryId(input),
      tags: input.tags, author: input.author, coverImage: input.coverImage, contentMarkdown: input.contentMarkdown,
      status: input.status, publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
    },
    include: { category: true },
  })
  res.status(201).json({ data: serializePost(post) })
}))

adminBlogRouter.put('/posts/:id', asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params)
  const input = postSchema.parse(req.body)
  const current = await prisma.post.findUnique({ where: { id } })
  if (!current) throw notFound('Artículo')
  const post = await prisma.post.update({
    where: { id },
    data: {
      title: input.title, slug: ensureSlug(input.slug, input.title), excerpt: input.excerpt, categoryId: await resolveCategoryId(input),
      tags: input.tags, author: input.author, coverImage: input.coverImage, contentMarkdown: input.contentMarkdown,
      status: input.status, publishedAt: input.status === 'PUBLISHED' ? (current.publishedAt ?? new Date()) : current.publishedAt,
    },
    include: { category: true },
  })
  res.json({ data: serializePost(post) })
}))

adminBlogRouter.post('/posts/:id/publish', asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params)
  const current = await prisma.post.findUnique({ where: { id } })
  if (!current) throw notFound('Artículo')
  const post = await prisma.post.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt: current.publishedAt ?? new Date() }, include: { category: true } })
  res.json({ data: serializePost(post) })
}))

adminBlogRouter.post('/posts/:id/unpublish', asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params)
  const post = await prisma.post.update({ where: { id }, data: { status: 'DRAFT' }, include: { category: true } })
  res.json({ data: serializePost(post) })
}))

adminBlogRouter.delete('/posts/:id', asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params)
  await prisma.post.delete({ where: { id } })
  res.status(204).end()
}))

// ---------- Categorías ----------
adminBlogRouter.get('/categories', asyncHandler(async (_req, res) => {
  const categories = await prisma.category.findMany({ orderBy: { id: 'asc' }, include: { _count: { select: { posts: true } } } })
  res.json({ data: categories.map(serializeCategory) })
}))

adminBlogRouter.post('/categories', asyncHandler(async (req, res) => {
  const { name } = categorySchema.parse(req.body)
  const category = await prisma.category.create({ data: { name, slug: slugify(name) || `categoria-${Date.now()}` } })
  res.status(201).json({ data: serializeCategory(category) })
}))

adminBlogRouter.put('/categories/:id', asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params)
  const { name } = categorySchema.parse(req.body)
  const category = await prisma.category.update({ where: { id }, data: { name, slug: slugify(name) || `categoria-${id}` } })
  res.json({ data: serializeCategory(category) })
}))

adminBlogRouter.delete('/categories/:id', asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params)
  const used = await prisma.post.count({ where: { categoryId: id } })
  if (used) throw new HttpError(409, 'CATEGORY_IN_USE', 'No puedes eliminar una categoría asignada a artículos')
  await prisma.category.delete({ where: { id } })
  res.status(204).end()
}))

// ---------- Contenido de la landing ----------
adminBlogRouter.get('/site-settings', asyncHandler(async (_req, res) => {
  const settings = await prisma.siteSettings.findUnique({ where: { id: 1 } })
  if (!settings) throw notFound('Configuración')
  res.json({ data: settings })
}))

adminBlogRouter.put('/site-settings', asyncHandler(async (req, res) => {
  const data = siteSettingsSchema.parse(req.body)
  const settings = await prisma.siteSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } })
  res.json({ data: settings })
}))

// ---------- Mensajes de contacto ----------
adminBlogRouter.get('/contact-messages', asyncHandler(async (_req, res) => {
  res.json({ data: await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' } }) })
}))

adminBlogRouter.delete('/contact-messages/:id', asyncHandler(async (req, res) => {
  const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params)
  await prisma.contactMessage.delete({ where: { id } })
  res.status(204).end()
}))
