import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './lib/env'
import { errorHandler, HttpError } from './lib/errors'
import { prisma } from './lib/prisma'
import { requireAuth } from './middleware/auth'
import { publicRouter } from './routes/public'
import { authRouter } from './routes/auth'
import { adminBlogRouter } from './routes/adminBlog'
import { adminSgcRouter } from './routes/adminSgc'
import { adminBackupRouter } from './routes/adminBackup'
import { adminCommentsRouter, publicCommentsRouter, readersRouter } from './routes/comments'

export const createApp = () => {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  app.use(helmet())
  app.use(cors({
    origin: (origin, callback) => {
      // Peticiones sin Origin (curl, healthchecks, proxy same-origin) se permiten.
      if (!origin || env.corsOrigins.includes(origin.replace(/\/$/, ''))) return callback(null, true)
      callback(new HttpError(403, 'CORS_NOT_ALLOWED', `Origen no permitido: ${origin}`))
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }))
  app.use(express.json({ limit: '5mb' }))

  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      res.json({ status: 'ok', service: 'gocta-backend', database: 'up', time: new Date().toISOString() })
    } catch {
      res.status(503).json({ status: 'error', service: 'gocta-backend', database: 'down', time: new Date().toISOString() })
    }
  })

  app.use('/api', publicRouter, publicCommentsRouter)
  app.use('/api/readers', readersRouter)
  app.use('/api/auth', authRouter)
  app.use('/api/admin', requireAuth, adminBlogRouter, adminSgcRouter, adminBackupRouter, adminCommentsRouter)

  app.use((_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Ruta no encontrada')))
  app.use(errorHandler)
  return app
}
