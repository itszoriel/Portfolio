import { randomUUID } from 'node:crypto'
import { Store, RESERVE } from '../server/store.mjs'
// Optional live test: writes ONLY ephemeral test keys in an isolated namespace.
// node --env-file=.env.local scripts/check-live-storage.mjs
const store = new Store({ ...process.env, WORKSPACE_NAMESPACE: `workspace-test-${randomUUID()}` })
const results = await Promise.all(Array.from({ length: 20 }, (_, i) => store.eval(RESERVE, ['usage', `lock:${i}`], [5, 6000, 30000, randomUUID()])))
if (results.filter(n => n === 1).length !== 5) throw new Error('Atomic Redis reservation integration failed')
console.log('LIVE Redis Lua test passed: exactly 5 of 20 parallel reservations accepted; total 30,000 tokens. Test keys expire automatically.')
