import { createApp } from './app'
import { env } from './lib/env'
import { prisma } from './lib/prisma'

const app = createApp()
const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`[gocta] API escuchando en el puerto ${env.port} (${env.nodeEnv})`)
  console.log(`[gocta] Orígenes CORS permitidos: ${env.corsOrigins.join(', ')}`)
})

const shutdown = (signal: string) => {
  console.log(`[gocta] ${signal} recibido, cerrando...`)
  server.close(() => { prisma.$disconnect().finally(() => process.exit(0)) })
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
