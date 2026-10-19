const required = (name: string): string => {
  const value = process.env[name]
  if (!value) throw new Error(`Variable de entorno requerida no definida: ${name}`)
  return value
}

export const env = {
  port: Number(process.env.BACKEND_PORT ?? process.env.PORT ?? 18083),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:18082,http://localhost:5173')
    .split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean),
  nodeEnv: process.env.NODE_ENV ?? 'development',
}

if (env.nodeEnv === 'production' && env.jwtSecret.length < 32) {
  console.warn('[gocta] ADVERTENCIA: JWT_SECRET tiene menos de 32 caracteres. Use un secreto largo y aleatorio en producción.')
}
