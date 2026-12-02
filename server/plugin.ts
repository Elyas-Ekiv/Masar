import type { Plugin } from 'vite'
import { handleApi } from './http.ts'

export function masarApi(): Plugin {
  return {
    name: 'masar-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        handleApi(req, res).then((handled) => {
          if (!handled) next()
        }).catch((error) => {
          const status = typeof error.status === 'number' ? error.status : 500
          const payload = JSON.stringify({ error: error instanceof Error ? error.message : 'Server error' })
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(payload)
        })
      })
    },
  }
}
