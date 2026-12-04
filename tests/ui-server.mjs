// Local-only simulated storage/provider UI fixture. Never deployed.
import http from 'node:http'
import { createServer } from 'vite'
import { makeHandler } from '../api/workspace.mjs'
import { sessionToken, cookie } from '../server/auth.mjs'
import { FakeStore, testEnv } from './helpers.mjs'

const env = { ...testEnv, APP_ORIGIN: 'http://127.0.0.1:5174', GEMINI_FREE_TIER_CONFIRMED: 'false' }
const handler = makeHandler({ env, store: new FakeStore() })
const vite = await createServer({ server: { middlewareMode: true, hmr: { port: 24680 } }, appType: 'spa' })
http.createServer(async (req, res) => {
  if (req.url === '/__test/session') {
    res.setHeader('Set-Cookie', cookie(sessionToken(env), env)); res.writeHead(302, { Location: '/admin/documents' }); res.end(); return
  }
  if (req.url.startsWith('/api/workspace')) {
    const chunks = []; for await (const chunk of req) chunks.push(chunk)
    req.body = Buffer.concat(chunks).toString(); await handler(req, res)
  } else vite.middlewares(req, res)
}).listen(5174, '127.0.0.1', () => console.log('SIMULATED UI fixture: http://127.0.0.1:5174/__test/session; memory records only; no real AI.'))
