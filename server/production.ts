import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { lstat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleApi } from './http.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '0.0.0.0'

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
}

const server = createServer(async (req, res) => {
  try {
    if (await handleApi(req, res)) return
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
    let file = path.normalize(path.join(dist, decodeURIComponent(url.pathname)))
    if (!file.startsWith(dist)) {
      res.statusCode = 403
      res.end('Forbidden')
      return
    }
    try {
      const stat = await lstat(file)
      if (stat.isDirectory()) file = path.join(file, 'index.html')
    } catch {
      file = path.join(dist, 'index.html')
    }
    const ext = path.extname(file)
    res.setHeader('Content-Type', types[ext] ?? 'application/octet-stream')
    createReadStream(file).on('error', () => {
      res.statusCode = 404
      res.end('Not found')
    }).pipe(res)
  } catch (error) {
    const status = typeof (error as { status?: number }).status === 'number' ? (error as { status: number }).status : 500
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Server error' }))
  }
})

server.listen(port, host, () => {
  console.log(`Masar on http://${host}:${port}`)
})
