// Run SpendSense AI on your own computer:  node dev-server.mjs  then open http://localhost:3000
// Serves the static files and runs the same /api functions that Vercel runs.
// Accounts and data are saved as files in the .data folder.
import http from 'node:http'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd(), PORT = process.env.PORT || 3000
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' }

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.slice(5).replace(/[^a-z]/g, '')
    try {
      const mod = await import(pathToFileURL(path.join(ROOT, 'api', name + '.js')).href)
      return mod.default(req, res)
    } catch {
      res.statusCode = 404; return res.end('{"error":"Not found"}')
    }
  }
  let file = path.join(ROOT, decodeURIComponent(url.pathname))
  if (!file.startsWith(ROOT) || file.includes(`${path.sep}.data`)) { res.statusCode = 403; return res.end() }
  if (url.pathname === '/') file = path.join(ROOT, 'index.html')
  try {
    const data = await fs.readFile(file)
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream')
    res.end(data)
  } catch {
    res.statusCode = 404; res.end('Not found')
  }
}).listen(PORT, () => console.log(`SpendSense AI running at http://localhost:${PORT}`))
