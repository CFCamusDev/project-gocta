import { PrismaClient } from '@prisma/client'
import { runSeed } from '../src/seed/runSeed'
import { seedHistory } from '../src/seed/history'

const prisma = new PrismaClient()

runSeed(prisma)
  .then(() => seedHistory(prisma))
  .then(() => console.log('[seed] Seeder finalizado correctamente.'))
  .catch((error) => { console.error('[seed] Error ejecutando el seeder:', error); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
