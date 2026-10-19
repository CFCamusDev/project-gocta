import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../lib/prisma'
import { asyncHandler, HttpError } from '../lib/errors'
import { loginSchema } from '../lib/schemas'
import { requireAuth, signToken } from '../middleware/auth'

export const authRouter = Router()

// Hash generado al iniciar para igualar tiempos de respuesta cuando el usuario no existe.
const dummyHash = bcrypt.hashSync('gocta-dummy-password', 12)

authRouter.post('/login', asyncHandler(async (req, res) => {
  const { username, password } = loginSchema.parse(req.body)
  const user = await prisma.user.findUnique({ where: { username } })
  const ok = await bcrypt.compare(password, user?.passwordHash ?? dummyHash)
  if (!user || !user.active || !ok) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos')
  const authUser = { id: user.id, username: user.username, name: user.name, role: user.role }
  res.json({ data: { token: signToken(authUser), user: authUser } })
}))

authRouter.get('/me', requireAuth, (req, res) => { res.json({ data: req.user }) })
