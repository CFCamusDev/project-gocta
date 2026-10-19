import { Router } from 'express'
import type { CardStatus, Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError, notFound } from '../lib/errors'
import { cardActionParam, cardSchema, codeParam, incidentSchema, runbookQuery } from '../lib/schemas'

export const adminSgcRouter = Router()

// ---------- Incidentes técnicos del SGCM (documentados por el SGC) ----------
adminSgcRouter.get('/incidents', asyncHandler(async (_req, res) => {
  res.json({ data: await prisma.incident.findMany({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }) })
}))

adminSgcRouter.get('/incidents/:id', asyncHandler(async (req, res) => {
  const { id } = codeParam.parse(req.params)
  const incident = await prisma.incident.findUnique({ where: { id }, include: { cards: true } })
  if (!incident) throw notFound('Incidente')
  res.json({ data: incident })
}))

adminSgcRouter.post('/incidents', asyncHandler(async (req, res) => {
  const data = incidentSchema.parse(req.body)
  res.status(201).json({ data: await prisma.incident.create({ data }) })
}))

// Permite renombrar el identificador; las tarjetas relacionadas se actualizan en cascada.
adminSgcRouter.put('/incidents/:id', asyncHandler(async (req, res) => {
  const { id } = codeParam.parse(req.params)
  const data = incidentSchema.parse(req.body)
  res.json({ data: await prisma.incident.update({ where: { id }, data }) })
}))

adminSgcRouter.delete('/incidents/:id', asyncHandler(async (req, res) => {
  const { id } = codeParam.parse(req.params)
  await prisma.incident.delete({ where: { id } })
  res.status(204).end()
}))

// ---------- Tarjetas de conocimiento ----------
adminSgcRouter.get('/knowledge-cards', asyncHandler(async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined
  const where: Prisma.KnowledgeCardWhereInput = status ? { status: status as CardStatus } : {}
  res.json({ data: await prisma.knowledgeCard.findMany({ where, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }) })
}))

adminSgcRouter.get('/knowledge-cards/:id', asyncHandler(async (req, res) => {
  const { id } = codeParam.parse(req.params)
  const card = await prisma.knowledgeCard.findUnique({ where: { id }, include: { incident: true } })
  if (!card) throw notFound('Tarjeta')
  res.json({ data: card })
}))

const ensureIncident = async (incidentId: string) => {
  if (!await prisma.incident.findUnique({ where: { id: incidentId } })) throw new HttpError(400, 'INVALID_INCIDENT', 'El incidente relacionado no existe')
}

adminSgcRouter.post('/knowledge-cards', asyncHandler(async (req, res) => {
  const data = cardSchema.parse(req.body)
  await ensureIncident(data.incidentId)
  res.status(201).json({ data: await prisma.knowledgeCard.create({ data: { ...data, status: 'PROPOSAL' } }) })
}))

adminSgcRouter.put('/knowledge-cards/:id', asyncHandler(async (req, res) => {
  const { id } = codeParam.parse(req.params)
  const data = cardSchema.parse(req.body)
  await ensureIncident(data.incidentId)
  res.json({ data: await prisma.knowledgeCard.update({ where: { id }, data }) })
}))

adminSgcRouter.delete('/knowledge-cards/:id', asyncHandler(async (req, res) => {
  const { id } = codeParam.parse(req.params)
  await prisma.knowledgeCard.delete({ where: { id } })
  res.status(204).end()
}))

const actionStatus: Record<string, CardStatus> = { approve: 'APPROVED', correct: 'CORRECTED', review: 'REVIEW', reject: 'REJECTED' }

// Flujo de validación humana: Propuesta → Revisión → Aprobación / Corrección / Rechazo.
adminSgcRouter.post('/knowledge-cards/:id/:action', asyncHandler(async (req, res) => {
  const { id, action } = cardActionParam.parse(req.params)
  const status = actionStatus[action]
  const decided = status !== 'REVIEW'
  const card = await prisma.knowledgeCard.update({
    where: { id },
    data: { status, ...(decided ? { validator: req.user?.name ?? 'Responsable técnico', validatedAt: new Date() } : {}) },
  })
  res.json({ data: card })
}))

// ---------- Runbook interno: SOLO tarjetas aprobadas ----------
adminSgcRouter.get('/runbook', asyncHandler(async (req, res) => {
  const { q, module } = runbookQuery.parse(req.query)
  const and: Prisma.KnowledgeCardWhereInput[] = [{ status: 'APPROVED' }]
  if (module && module !== 'all') and.push({ incident: { module } })
  if (q) and.push({ OR: [
    { detectedPattern: { contains: q } }, { probableCause: { contains: q } }, { recommendedAction: { contains: q } },
    { incident: { symptom: { contains: q } } }, { incident: { rootCause: { contains: q } } }, { incident: { module: { contains: q } } },
  ] })
  const cards = await prisma.knowledgeCard.findMany({ where: { AND: and }, include: { incident: true }, orderBy: { id: 'asc' } })
  res.json({ data: cards })
}))

// ---------- Alertas demostrativas (no es monitoreo real) ----------
adminSgcRouter.get('/alerts', asyncHandler(async (_req, res) => {
  res.json({ data: await prisma.alert.findMany({ orderBy: { createdAt: 'desc' } }) })
}))
