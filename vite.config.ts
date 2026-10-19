import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // En desarrollo, /api y /health se redirigen al backend local si VITE_API_URL está vacío.
  server: { proxy: { '/api': 'http://localhost:18083', '/health': 'http://localhost:18083' } },
})
