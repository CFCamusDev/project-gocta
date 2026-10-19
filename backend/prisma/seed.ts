import { PrismaClient } from '@prisma/client'
import { runSeed } from '../src/seed/runSeed'

const prisma = new PrismaClient()

runSeed(prisma)
  .then(() => console.log('[seed] Seeder finalizado correctamente.'))
  .catch((error) => { console.error('[seed] Error ejecutando el seeder:', error); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
