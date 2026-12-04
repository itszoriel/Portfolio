import { readFileSync } from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { z } from 'zod'
import { Store, HttpError, CAS, SAVE_APPLICATION } from '../server/store.mjs'
import { authenticated, configured, verifyPassword, sessionToken, cookie, requireOrigin } from '../server/auth.mjs'
import { seedProfile, validateProfile, validateReferences, inputSchema, saveSchema, standard, hash, approved } from '../server/domain.mjs'
import { generate, usage } from '../server/ai.mjs'
import { createPack, createPdf, filename } from '../server/documents.mjs'

export const config = { maxDuration: 60 }
const loginLimit = `local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],900) end return n`
export function makeHandler({ env = process.env, store = new Store(env), transport = fetch } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store, max-age=0')
    res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    const url = new URL(req.url, 'http://localhost'); const action = url.searchParams.get('action') || 'session'
    const send = (status, value) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(value)) }
    try {
      if (action === 'page') {
        if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Method not allowed.')
        const login = url.searchParams.get('path') === 'login'
        if (!login && !authenticated(req, env)) { res.statusCode = 302; res.setHeader('Location', '/admin/login'); res.end(); return }
        res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(req.method === 'HEAD' ? undefined : readFileSync(new URL('../dist/index.html', import.meta.url))); return
      }
      if (action === 'session' && req.method === 'GET') return send(200, { configured: configured(env), authenticated: authenticated(req, env) })
      if (!['GET', 'POST'].includes(req.method)) throw new HttpError(405, 'Method not allowed.')
      if (req.method === 'POST') requireOrigin(req, env)
      if (!configured(env)) throw new HttpError(503, 'Owner login is blocked until OWNER_EMAIL, OWNER_PASSWORD_HASH, SESSION_SECRET, and APP_ORIGIN are configured.')
      let body = req.body
      if (req.method === 'POST') {
        if (typeof body === 'string') { if (Buffer.byteLength(body) > 300000) throw new HttpError(413, 'Request too large.'); body = JSON.parse(body) }
        if (Buffer.byteLength(JSON.stringify(body || {})) > 300000) throw new HttpError(413, 'Request too large.')
      }
      if (action === 'login' && req.method === 'POST') {
        const input = z.object({ email: z.string().email().max(250), password: z.string().min(1).max(256) }).strict().parse(body)
        const ip = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || 'local').split(',')[0]
        const identity = createHash('sha256').update(ip + env.SESSION_SECRET).digest('hex')
        // Both global and per-IP ceilings are shared; no client-supplied identity can bypass the global ceiling.
        const perIp = await store.eval(loginLimit, [`login:${identity}`])
        const global = await store.eval(loginLimit, ['login:global'])
        if (perIp > 10 || global > 60) throw new HttpError(429, 'Too many login attempts. Wait 15 minutes.')
        if (!verifyPassword(input.email, input.password, env)) throw new HttpError(401, 'Owner login was not accepted.')
        res.setHeader('Set-Cookie', cookie(sessionToken(env), env)); return send(200, { ok: true })
      }
      if (!authenticated(req, env)) throw new HttpError(401, 'Owner login required.')
      if (action === 'logout' && req.method === 'POST') { res.setHeader('Set-Cookie', cookie('', env)); return send(200, { ok: true }) }
      const profile = async () => await store.get('profile') || seedProfile()
      const application = async id => {
        if (!z.string().uuid().safeParse(id).success) throw new HttpError(400, 'Invalid application ID.')
        const a = await store.get(`application:${id}`)
        if (!a) throw new HttpError(404, 'Application not found.')
        return a
      }
      if (action === 'profile' && req.method === 'GET') { const p = await profile(); return send(200, { profile: p, standard: standard(p) }) }
      if (action === 'profile' && req.method === 'POST') {
        const p = validateProfile(body.profile); const current = await store.get('profile')
        if (body.baseVersion !== (current?.version || seedProfile().version)) throw new HttpError(409, 'Profile changed in another tab. Reload before saving.')
        p.version = `profile-${new Date().toISOString()}-${randomUUID().slice(0, 8)}`
        if (!await store.eval(CAS, ['profile', 'profile-history'], [current?.version || '', JSON.stringify(p)])) throw new HttpError(409, 'Profile changed. Reload before saving.')
        return send(200, { profile: p, standard: standard(p) })
      }
      if (action === 'profile-history' && req.method === 'GET') return send(200, { versions: (await store.command('LRANGE', store.key('profile-history'), 0, 49)).map(JSON.parse) })
      if (action === 'usage' && req.method === 'GET') return send(200, await usage(store, env))
      if (action === 'applications' && req.method === 'GET') {
        const ids = await store.command('ZREVRANGE', store.key('applications'), 0, 199)
        const records = await Promise.all(ids.map(id => application(id)))
        const skillCounts = {}
        records.forEach(a => {
          const requested = new Set(a.content.requirements.flatMap(r => r.claimIds).map(id => a.profileSnapshot.claims.find(c => c.id === id && c.category === 'skill')?.title).filter(Boolean))
          requested.forEach(title => { skillCounts[title] = (skillCounts[title] || 0) + 1 })
        })
        return send(200, { applications: records, skillCounts })
      }
      if (action === 'save' && req.method === 'POST') {
        const a = saveSchema.parse(body); validateProfile(a.profileSnapshot); validateReferences(a.content, a.profileSnapshot)
        if (a.interview) validateReferences(a.interview, a.profileSnapshot)
        if (a.feedback) validateReferences(a.feedback, a.profileSnapshot)
        if (a.input.coverLetter && !a.content.coverLetter.trim() || a.input.email && !a.content.email.trim()) throw new HttpError(400, 'Write the selected optional letter/email, or deselect it before saving.')
        const id = a.id || randomUUID(); const old = a.id ? await application(a.id) : null
        // Editing drafts cannot silently replace the historical master profile.
        if (old && hash(old.profileSnapshot) !== hash(a.profileSnapshot)) throw new HttpError(409, 'Profile snapshot is immutable. Create a new application for a new profile version.')
        if (!old && hash(await profile()) !== hash(a.profileSnapshot)) throw new HttpError(409, 'Profile changed. Reload before creating this application.')
        const saved = { ...a, id, revision: a.revision + 1, documentVersion: randomUUID(), createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() }
        const ok = await store.eval(SAVE_APPLICATION, [`application:${id}`, `history:${id}`, 'applications'], [a.revision, JSON.stringify(saved), Date.now(), id])
        if (ok === -1) throw new HttpError(409, 'Workspace limit of 200 applications reached. Export records before increasing the configured storage capacity.')
        if (!ok) throw new HttpError(409, 'Application changed in another tab. Reload before saving.')
        return send(200, { application: saved })
      }
      if (action === 'history' && req.method === 'GET') { const a = await application(url.searchParams.get('id')); return send(200, { versions: (await store.command('LRANGE', store.key(`history:${a.id}`), 0, 49)).map(JSON.parse) }) }
      if (action === 'download' && req.method === 'GET') {
        const current = await application(url.searchParams.get('id'))
        let a = current
        if (url.searchParams.get('version')) {
          const versions = (await store.command('LRANGE', store.key(`history:${a.id}`), 0, 49)).map(JSON.parse)
          a = versions.find(v => v.documentVersion === url.searchParams.get('version'))
          if (!a) throw new HttpError(404, 'Document version no longer retained.')
        }
        const kind = url.searchParams.get('kind') || 'zip'
        if (!['cv', 'photo', 'ats', 'letter', 'email', 'zip'].includes(kind)) throw new HttpError(400, 'Unknown document type.')
        if (kind === 'letter' && !a.input.coverLetter || kind === 'email' && !a.input.email) throw new HttpError(400, 'Optional document is not selected.')
        const bytes = kind === 'zip' ? await createPack(a) : kind === 'email' ? Buffer.from(a.content.email) : await createPdf(a, kind)
        res.setHeader('Content-Type', kind === 'zip' ? 'application/zip' : kind === 'email' ? 'text/plain; charset=utf-8' : 'application/pdf')
        res.setHeader('Content-Disposition', `${url.searchParams.get('inline') === '1' && !['zip', 'email'].includes(kind) ? 'inline' : 'attachment'}; filename="${filename(a, `${kind}.${kind === 'zip' ? 'zip' : kind === 'email' ? 'txt' : 'pdf'}`)}"`)
        res.end(Buffer.from(bytes)); return
      }
      if (['tailor', 'interview', 'feedback'].includes(action) && req.method === 'POST') {
        let p; let input; let context = null
        if (action === 'tailor') { p = await profile(); input = inputSchema.parse(body.input) }
        else {
          const a = await application(body.id); p = a.profileSnapshot; input = a.input
          if (action === 'interview') context = { requirements: a.content.requirements }
          else {
            const index = z.number().int().min(0).max(4).parse(body.questionIndex)
            const question = a.interview?.questions[index]
            if (!question) throw new HttpError(400, 'Save interview preparation first.')
            context = { question, answer: z.string().min(1).max(4000).parse(body.answer) }
            const necessary = new Set(question.claimIds)
            p = { ...p, claims: approved(p).filter(c => necessary.has(c.id)) }
          }
        }
        return send(200, await generate({ kind: action, input, context, profile: p, store, env, transport }))
      }
      throw new HttpError(404, 'Unknown workspace action.')
    } catch (error) {
      if (error instanceof z.ZodError) return send(400, { error: 'Invalid structured data.', issues: error.issues.map(i => `${i.path.join('.')}: ${i.message}`) })
      if (error instanceof SyntaxError) return send(400, { error: 'Invalid JSON.' })
      return send(error.status || 503, { error: error instanceof HttpError ? error.message : 'Workspace operation failed. No automatic retry. Check server configuration or try manual editing.' })
    }
  }
}
export default makeHandler()
