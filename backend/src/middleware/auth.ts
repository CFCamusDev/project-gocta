import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../lib/env'
import { HttpError } from '../lib/errors'

export interface AuthUser { id: number; username: string; name: string; role: 'ADMIN' | 'EDITOR' }
export interface AuthReader { id: number; name: string; email: string }

declare module 'express-serve-static-core' {
  interface Request { user?: AuthUser; reader?: AuthReader }
}

// "typ" separa los tokens administrativos de los de lectores del blog.
export const signToken = (user: AuthUser) =>
  jwt.sign({ typ: 'admin', username: user.username, name: user.name, role: user.role }, env.jwtSecret, { subject: String(user.id), expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] })

export const signReaderToken = (reader: AuthReader) =>
  jwt.sign({ typ: 'reader', name: reader.name, email: reader.email }, env.jwtSecret, { subject: String(reader.id), expiresIn: '30d' })

const readBearer = (header?: string) => {
  const [scheme, token] = (header ?? '').split(' ')
  return scheme === 'Bearer' && token ? token : null
}

const verify = (token: string, typ: 'admin' | 'reader') => {
  const payload = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload
  if (payload.typ !== typ) throw new Error('Tipo de token inválido')
  return payload
}

/** Exige un token administrativo válido. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = readBearer(req.headers.authorization)
  if (!token) return next(new HttpError(401, 'UNAUTHORIZED', 'Se requiere autenticación'))
  try {
    const payload = verify(token, 'admin')
    req.user = { id: Number(payload.sub), username: String(payload.username), name: String(payload.name), role: payload.role }
    next()
  } catch {
    next(new HttpError(401, 'INVALID_TOKEN', 'Sesión inválida o expirada'))
  }
}

/** Autorización por rol. */
export const requireRole = (...roles: AuthUser['role'][]): RequestHandler => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new HttpError(403, 'FORBIDDEN', 'No tiene permisos para esta acción'))
  next()
}

/** Token de lector opcional (comentarios como invitado o como lector registrado). */
export const optionalReader: RequestHandler = (req, _res, next) => {
  const token = readBearer(req.headers.authorization)
  if (!token) return next()
  try {
    const payload = verify(token, 'reader')
    req.reader = { id: Number(payload.sub), name: String(payload.name), email: String(payload.email) }
    next()
  } catch {
    next(new HttpError(401, 'INVALID_TOKEN', 'Sesión de lector inválida o expirada'))
  }
}

export const requireReader: RequestHandler = (req, res, next) => {
  optionalReader(req, res, (err?: unknown) => {
    if (err) return next(err)
    if (!req.reader) return next(new HttpError(401, 'UNAUTHORIZED', 'Debe iniciar sesión como lector'))
    next()
  })
}
