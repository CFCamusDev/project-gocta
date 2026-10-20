import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express'
import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message)
  }
}

export const notFound = (what = 'Recurso') => new HttpError(404, 'NOT_FOUND', `${what} no encontrado`)

/** Envuelve handlers async para propagar errores al middleware central. */
export const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { fn(req, res, next).catch(next) }

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    console.warn(`[gocta] 400 validación ${_req.method} ${_req.originalUrl}:`, JSON.stringify(err.flatten().fieldErrors))
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Datos de entrada inválidos', details: err.flatten() } })
    return
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } })
    return
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ error: { code: 'CONFLICT', message: 'Ya existe un registro con ese valor único', details: err.meta } })
      return
    }
    if (err.code === 'P2025') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Recurso no encontrado' } })
      return
    }
    if (err.code === 'P2003') {
      res.status(409).json({ error: { code: 'FOREIGN_KEY', message: 'El registro está relacionado con otros datos' } })
      return
    }
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'El cuerpo de la petición no es JSON válido' } })
    return
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'El cuerpo de la petición es demasiado grande' } })
    return
  }
  console.error('[gocta] Error no controlado:', err)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } })
}
