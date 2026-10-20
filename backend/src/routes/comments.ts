import { Router } from 'express'
import bcrypt from 'bcryptjs'
import type { Comment, CommentStatus, Post, Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError, notFound } from '../lib/errors'
import { optionalReader, requireReader, signReaderToken } from '../middleware/auth'

const name = z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(120)
const email = z.string().trim().toLowerCase().email('Correo inválido').max(200)
const password = z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(200)
const content = z.string().trim().min(3, 'El comentario es demasiado corto').max(3000, 'Máximo 3000 caracteres')

const registerSchema = z.object({ name, email, password })
const loginSchema = z.object({ email, password: z.string().min(1).max(200) })
const guestCommentSchema = z.object({ authorName: name, authorEmail: email, content, website: z.string().max(200).optional() })
const readerCommentSchema = z.object({ content, website: z.string().max(200).optional() })

// Vista pública: nunca expone el correo del autor.
const publicComment = (c: Comment) => ({ id: c.id, authorName: c.authorName, content: c.content, createdAt: c.createdAt })

export const adminComment = (c: Comment & { post?: Pick<Post, 'id' | 'title' | 'slug'> | null }) => ({
  id: c.id, postId: c.postId, post: c.post ? { id: c.post.id, title: c.post.title, slug: c.post.slug } : null,
  readerId: c.readerId, authorName: c.authorName, authorEmail: c.authorEmail, content: c.content, status: c.status,
  reviewedBy: c.reviewedBy, reviewedAt: c.reviewedAt, createdAt: c.createdAt,
})

// ---------- Lectores (registro e inicio de sesión públicos) ----------
export const readersRouter = Router()

const dummyHash = bcrypt.hashSync('gocta-reader-dummy', 10)

readersRouter.post('/register', asyncHandler(async (req, res) => {
  const data = registerSchema.parse(req.body)
  if (await prisma.reader.findUnique({ where: { email: data.email } })) throw new HttpError(409, 'EMAIL_IN_USE', 'Ya existe una cuenta con ese correo')
  const reader = await prisma.reader.create({ data: { name: data.name, email: data.email, passwordHash: await bcrypt.hash(data.password, 12) } })
  const auth = { id: reader.id, name: reader.name, email: reader.email }
  res.status(201).json({ data: { token: signReaderToken(auth), reader: auth } })
}))

readersRouter.post('/login', asyncHandler(async (req, res) => {
  const data = loginSchema.parse(req.body)
  const reader = await prisma.reader.findUnique({ where: { email: data.email } })
  const ok = await bcrypt.compare(data.password, reader?.passwordHash ?? dummyHash)
  if (!reader || !reader.active || !ok) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos')
  const auth = { id: reader.id, name: reader.name, email: reader.email }
  res.json({ data: { token: signReaderToken(auth), reader: auth } })
}))

readersRouter.get('/me', requireReader, (req, res) => { res.json({ data: req.reader }) })

// ---------- Comentarios públicos ----------
export const publicCommentsRouter = Router()

const findPublishedPost = async (slug: string) => {
  const post = await prisma.post.findFirst({ where: { slug, status: 'PUBLISHED' }, select: { id: true } })
  if (!post) throw notFound('Artículo')
  return post
}

// Solo comentarios aprobados.
publicCommentsRouter.get('/blog/posts/:slug/comments', asyncHandler(async (req, res) => {
  const post = await findPublishedPost(String(req.params.slug))
  const comments = await prisma.comment.findMany({ where: { postId: post.id, status: 'APPROVED' }, orderBy: { createdAt: 'asc' } })
  res.json({ data: comments.map(publicComment) })
}))

// Como invitado (nombre + correo) o como lector autenticado. Siempre queda PENDING.
publicCommentsRouter.post('/blog/posts/:slug/comments', optionalReader, asyncHandler(async (req, res) => {
  const post = await findPublishedPost(String(req.params.slug))
  let data: Prisma.CommentUncheckedCreateInput
  if (req.reader) {
    const input = readerCommentSchema.parse(req.body)
    if (input.website) { console.warn(`[comments] honeypot activado (lector ${req.reader.id})`); throw new HttpError(400, 'SPAM_DETECTED', 'Comentario rechazado por el filtro anti-spam') }
    const reader = await prisma.reader.findUnique({ where: { id: req.reader.id } })
    if (!reader || !reader.active) throw new HttpError(401, 'INVALID_TOKEN', 'La cuenta de lector no está disponible')
    data = { postId: post.id, readerId: reader.id, authorName: reader.name, authorEmail: reader.email, content: input.content }
  } else {
    const input = guestCommentSchema.parse(req.body)
    // Campo trampa (honeypot): los humanos no lo ven ni lo completan.
    if (input.website) { console.warn('[comments] honeypot activado (invitado)'); throw new HttpError(400, 'SPAM_DETECTED', 'Comentario rechazado por el filtro anti-spam') }
    data = { postId: post.id, authorName: input.authorName, authorEmail: input.authorEmail, content: input.content }
  }
  const comment = await prisma.comment.create({ data })
  res.status(201).json({ data: { id: comment.id, status: comment.status, message: 'Comentario recibido. Será visible cuando el equipo lo apruebe.' } })
}))

// ---------- Moderación (montado bajo /api/admin con requireAuth) ----------
export const adminCommentsRouter = Router()

adminCommentsRouter.get('/comments', asyncHandler(async (req, res) => {
  const { status, q } = z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(), q: z.string().trim().max(200).optional() }).parse(req.query)
  const where: Prisma.CommentWhereInput = {}
  if (status) where.status = status
  if (q) where.OR = [{ content: { contains: q } }, { authorName: { contains: q } }, { authorEmail: { contains: q } }, { post: { title: { contains: q } } }]
  const comments = await prisma.comment.findMany({ where, include: { post: { select: { id: true, title: true, slug: true } } }, orderBy: { createdAt: 'desc' } })
  res.json({ data: comments.map(adminComment) })
}))

const actions: Record<string, CommentStatus> = { approve: 'APPROVED', reject: 'REJECTED', pending: 'PENDING' }

adminCommentsRouter.post('/comments/:id/:action', asyncHandler(async (req, res) => {
  const { id, action } = z.object({ id: z.coerce.number().int().positive(), action: z.enum(['approve', 'reject', 'pending']) }).parse(req.params)
  const status = actions[action]
  const comment = await prisma.comment.update({
    where: { id },
    data: { status, reviewedBy: status === 'PENDING' ? null : req.user?.name ?? 'Administrador', reviewedAt: status === 'PENDING' ? null : new Date() },
    include: { post: { select: { id: true, title: true, slug: true } } },
  })
  res.json({ data: adminComment(comment) })
}))

adminCommentsRouter.delete('/comments/:id', asyncHandler(async (req, res) => {
  const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params)
  await prisma.comment.delete({ where: { id } })
  res.status(204).end()
}))
