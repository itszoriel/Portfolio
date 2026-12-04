import http from 'node:http'
import { createServer } from 'vite'
import handler from '../api/workspace.mjs'

// node --env-file=.env.local scripts/workspace-dev.mjs
// The local server is loopback-only and executes the real server handler.
const vite = await createServer({ server: { middlewareMode: true, hmr: { port: 24679 } }, appType: 'spa' })
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:5173')
  if (url.pathname === '/api/workspace') {
    const chunks = []; let length = 0
    for await (const chunk of req) {
      length += chunk.length
      if (length > 300000) { res.writeHead(413); res.end('Request too large'); return }
      chunks.push(chunk)
    }
    req.body = Buffer.concat(chunks).toString()
    await handler(req, res)
  } else if (url.pathname.startsWith('/server/') || url.pathname.startsWith('/api/') || url.pathname.includes('.env')) {
    res.writeHead(404); res.end()
  } else vite.middlewares(req, res)
})
server.listen(5173, '127.0.0.1', () => console.log('Workspace dev server: http://127.0.0.1:5173 (APP_ORIGIN must match)'))
