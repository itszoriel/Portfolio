import { randomBytes, scryptSync } from 'node:crypto'
import { RESERVE, SETTLE, CAS, SAVE_APPLICATION } from '../server/store.mjs'
// Explicitly simulated Redis, not a live provider. The production Lua integration
// can be exercised with scripts/check-live-storage.mjs against a disposable namespace.
export class FakeStore {
  data = new Map(); counters = new Map(); lists = new Map(); index = new Set()
  key(k) { return k }
  async get(k) { return structuredClone(this.data.get(k) || null) }
  async set(k, v) { this.data.set(k, structuredClone(v)); return 'OK' }
  async command(op, key, ...args) {
    if (op === 'HGETALL') return Object.entries(this.counters.get(key) || {}).flat()
    if (op === 'HSET') { const c = this.counters.get(key) || {}; c[args[0]] = Number(args[1]); this.counters.set(key, c); return 1 }
    if (op === 'HINCRBY') { const c = this.counters.get(key) || {}; c[args[0]] = (c[args[0]] || 0) + Number(args[1]); this.counters.set(key, c); return c[args[0]] }
    if (op === 'LRANGE') return (this.lists.get(key) || []).slice(0, 50)
    if (op === 'ZREVRANGE') return [...this.index]
    throw Error(`Unsupported simulation ${op}`)
  }
  async eval(script, keys, args = []) {
    if (script === RESERVE) {
      const c = this.counters.get(keys[0]) || {}
      if (this.data.has(keys[1])) return -2
      if (c.providerBlocked) return -3
      if ((c.requests || 0) >= args[0] || (c.reservedTokens || 0) + args[1] > args[2]) return -1
      c.requests = (c.requests || 0) + 1; c.reservedTokens = (c.reservedTokens || 0) + args[1]
      this.counters.set(keys[0], c); this.data.set(keys[1], args[3]); return 1
    }
    if (script === SETTLE) {
      const c = this.counters.get(keys[0]); c.reportedTokens = (c.reportedTokens || 0) + args[0]; c.thinkingTokens = (c.thinkingTokens || 0) + args[1]; c.usageReports = (c.usageReports || 0) + 1; return 1
    }
    if (script === CAS) {
      const old = this.data.get(keys[0]); if ((old?.version || '') !== args[0]) return 0
      this.data.set(keys[0], JSON.parse(args[1])); this.lists.set(keys[1], [args[1], ...(this.lists.get(keys[1]) || [])].slice(0, 50)); return 1
    }
    if (script === SAVE_APPLICATION) {
      const old = this.data.get(keys[0]); if ((old?.revision || 0) !== args[0]) return 0
      this.data.set(keys[0], JSON.parse(args[1])); this.lists.set(keys[1], [args[1], ...(this.lists.get(keys[1]) || [])].slice(0, 50)); this.index.add(args[3]); return 1
    }
    if (script.includes("redis.call('GET',KEYS[1])==ARGV[1]")) { if (this.data.get(keys[0]) === args[0]) this.data.delete(keys[0]); return 1 }
    if (script.includes("redis.call('INCR'")) { const n = (this.data.get(keys[0]) || 0) + 1; this.data.set(keys[0], n); return n }
    throw Error('Unknown Lua simulation')
  }
}
const salt = randomBytes(16).toString('hex'); export const password = 'test-only-password-random-' + randomBytes(8).toString('hex')
export const testEnv = { APP_ORIGIN: 'http://127.0.0.1:5173', OWNER_EMAIL: 'test-owner@example.invalid', OWNER_PASSWORD_HASH: `${salt}:${scryptSync(password, salt, 64).toString('hex')}`, SESSION_SECRET: randomBytes(48).toString('hex'), GEMINI_API_KEY: 'test-only-not-a-real-key', GEMINI_FREE_TIER_CONFIRMED: 'true' }
