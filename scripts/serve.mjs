/**
 * Servidor estático mínimo para o build (dist/), equivalente ao que um host de
 * produção (Vercel, Netlify, Cloudflare Pages) faz e o `vite preview` não faz:
 * compressão brotli/gzip, cache imutável para /assets e fallback de SPA para index.html.
 *
 *   node scripts/serve.mjs [porta] [pasta]
 *
 * Usado pela auditoria Lighthouse para que os tamanhos de transferência sejam
 * os de produção. Não altera a aplicação.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
}
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt'])

export function startStaticServer(port = 4173, directory = join(root, 'dist')) {
  const cache = new Map()
  const server = createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
    let file = normalize(join(directory, pathname))
    if (!file.startsWith(directory)) {
      response.writeHead(403).end()
      return
    }
    // Rotas da SPA (sem arquivo correspondente) recebem o index.html.
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(directory, 'index.html')

    const extension = extname(file)
    const headers = {
      'Content-Type': TYPES[extension] ?? 'application/octet-stream',
      'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    }
    const accepted = String(request.headers['accept-encoding'] ?? '')
    const encoding = accepted.includes('br') ? 'br' : accepted.includes('gzip') ? 'gzip' : null
    if (encoding && COMPRESSIBLE.has(extension)) {
      const key = `${encoding}:${file}`
      if (!cache.has(key)) {
        const source = readFileSync(file)
        cache.set(key, encoding === 'br' ? brotliCompressSync(source) : gzipSync(source, { level: 9 }))
      }
      const body = cache.get(key)
      response.writeHead(200, { ...headers, 'Content-Encoding': encoding, 'Content-Length': body.length, Vary: 'Accept-Encoding' })
      response.end(body)
      return
    }
    response.writeHead(200, { ...headers, 'Content-Length': statSync(file).size })
    createReadStream(file).pipe(response)
  })
  return new Promise((resolve) => server.listen(port, () => resolve(server)))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 4173
  const directory = process.argv[3] ? join(process.cwd(), process.argv[3]) : join(root, 'dist')
  await startStaticServer(port, directory)
  console.log(`Servindo ${directory} em http://localhost:${port} (brotli/gzip + fallback de SPA)`)
}
