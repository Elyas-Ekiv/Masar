import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { masarApi } from './server/plugin.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (env.DATABASE_URL) process.env.DATABASE_URL = env.DATABASE_URL
  else if (!process.env.DATABASE_URL) process.env.DATABASE_URL = 'file:./dev.db'
  if (env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY
  if (env.ANTHROPIC_MODEL) process.env.ANTHROPIC_MODEL = env.ANTHROPIC_MODEL
  if (env.MS_CLIENT_ID) process.env.MS_CLIENT_ID = env.MS_CLIENT_ID
  if (env.VITE_MS_CLIENT_ID) process.env.VITE_MS_CLIENT_ID = env.VITE_MS_CLIENT_ID
  return {
    plugins: [react(), masarApi()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
    },
  }
})
