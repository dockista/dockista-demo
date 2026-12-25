// A static server for development. JavaScript modules do not load from file://, that is all it is for.
//
//   node scripts/serve.mjs [port]
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'

const root = join(import.meta.dirname, '..') + sep
const port = Number(process.argv[2] ?? process.env.PORT ?? 5173)
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp',
}

createServer(async (request, response) => {
  const fail = (status) => response.writeHead(status, { 'content-type': 'text/plain' }).end(String(status))
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path))
    const type = TYPES[extname(file)]
    // Only files of the site: nothing above it, and nothing hidden such as .git.
    if (!type || !file.startsWith(root) || file.slice(root.length).startsWith('.') || !(await stat(file)).isFile()) return fail(404)
    response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
    createReadStream(file).pipe(response)
  } catch {
    fail(404)
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
