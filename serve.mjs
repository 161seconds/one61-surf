// Tiny static server: ES modules do not load from file://.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url)), port = Number(process.env.PORT) || 5161
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain' }

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = normalize(join(root, path.endsWith('/') ? path + 'index.html' : path))
    if (!file.startsWith(root) || file.split(sep).some(p => p.startsWith('.') && p.length > 1)) throw new Error('outside the project')
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': (types[extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-cache' })
    res.end(body)
  } catch { res.writeHead(404); res.end('Not found') }
}).on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Cổng ${port} đang bận. Có thể game đã chạy sẵn, mở thử http://localhost:${port}` : e.message); process.exitCode = 1
}).listen(port, '127.0.0.1', () => console.log(`Mở http://localhost:${port}`))
