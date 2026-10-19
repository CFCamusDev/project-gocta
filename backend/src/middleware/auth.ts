import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../lib/env'
import { HttpError } from '../lib/errors'

export interface AuthUser { id: number; username: string; name: string; role: 'ADMIN' | 'EDITOR' }

declare module 'express-serve-static-core' {
  interface Request { user?: AuthUser }
}

export const signToken = (user: AuthUser) =>
  jwt.sign({ username: user.username, name: user.name, role: user.role }, env.jwtSecret, { subject: String(user.id), expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] })

/** Exige un token Bearer válido. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization ?? ''
  const [scheme, token] = header.split(' ')
  if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'UNAUTHORIZED', 'Se requiere autenticación'))
  try {
    const payload = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload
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
