import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { HttpError } from './store.mjs'

export function configured(env) {
  return Boolean(env.OWNER_EMAIL && /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(env.OWNER_PASSWORD_HASH || '') && env.SESSION_SECRET?.length >= 32 && env.APP_ORIGIN)
}
function sign(value, env) { return createHmac('sha256', env.SESSION_SECRET).update(value).digest('base64url') }
export function sessionToken(env, now = Date.now()) {
  const data = Buffer.from(JSON.stringify({ owner: env.OWNER_EMAIL.toLowerCase(), exp: now + 8 * 3600000, nonce: randomBytes(16).toString('hex') })).toString('base64url')
  return `${data}.${sign(data, env)}`
}
export function authenticated(req, env, now = Date.now()) {
  if (!configured(env)) return false
  try {
    const token = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('workspace_session='))?.slice(18)
    if (!token) return false
    const [data, signature] = token.split('.')
    const expected = Buffer.from(sign(data, env)); const actual = Buffer.from(signature || '')
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString())
    return payload.owner === env.OWNER_EMAIL.toLowerCase() && payload.exp > now && payload.exp <= now + 8 * 3600000
  } catch { return false }
}
export function verifyPassword(email, password, env) {
  const [salt, expected] = env.OWNER_PASSWORD_HASH.split(':')
  const actual = scryptSync(password, salt, 64)
  return timingSafeEqual(actual, Buffer.from(expected, 'hex')) && email.toLowerCase() === env.OWNER_EMAIL.toLowerCase()
}
export function cookie(token, env) { return `workspace_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${token ? 28800 : 0}${env.APP_ORIGIN?.startsWith('https:') ? '; Secure' : ''}` }
export function requireOrigin(req, env) {
  if (!env.APP_ORIGIN || req.headers.origin !== new URL(env.APP_ORIGIN).origin) throw new HttpError(403, 'Request origin is not authorized.')
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) throw new HttpError(415, 'JSON requests are required.')
}
