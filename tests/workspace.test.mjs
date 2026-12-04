import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { configured, sessionToken, authenticated, verifyPassword } from '../server/auth.mjs'
import { seedProfile, standard, validateProfile, validateReferences, contentSchema } from '../server/domain.mjs'
import { generate, usage, dayWindow } from '../server/ai.mjs'
import { makeHandler } from '../api/workspace.mjs'
import { createPack, createPdf } from '../server/documents.mjs'
import { Store } from '../server/store.mjs'

import { FakeStore, testEnv, password } from './helpers.mjs'
function req(action, body, signed = true, origin = testEnv.APP_ORIGIN) {
  return { url: `/api/workspace?action=${action}`, method: body === undefined ? 'GET' : 'POST', body, headers: { origin, 'content-type': 'application/json', cookie: signed ? `workspace_session=${sessionToken(testEnv)}` : '' } }
}
async function invoke(handler, request) {
  const result = { status: 200, headers: {}, body: null }
  const res = { setHeader(k, v) { result.headers[k] = v }, set statusCode(v) { result.status = v }, end(v) { result.body = v; if (result.headers['Content-Type'] === 'application/json') result.json = JSON.parse(v) } }
  await handler(request, res); return result
}
function application() {
  const p = seedProfile()
  return { revision: 0, input: { role: 'Junior Application Developer', company: 'Fictional Test Company', type: 'Entry-Level Employment', jobLink: '', jobDescription: 'React and API integration', companyInformation: '', instructions: '', coverLetter: false, email: false }, content: standard(p), profileSnapshot: p, status: 'Draft', notes: '', appliedDate: '', interview: null, feedback: null, template: 'Classic', source: 'Automated test fixture' }
}
function provider(content, options = {}) {
  let generations = 0; const calls = []
  return { calls, get generations() { return generations }, transport: async (url, request) => {
    calls.push({ url, body: JSON.parse(request.body) })
    if (url.endsWith(':countTokens')) return Response.json({ totalTokens: options.inputTokens || 2000 })
    generations++
    if (options.fail) return Response.json({}, { status: options.fail })
    return Response.json({ candidates: [{ finishReason: options.finish || 'STOP', content: { parts: [{ text: options.malformed ? '{broken' : JSON.stringify(content) }] } }], ...(options.missingUsage ? {} : { usageMetadata: { totalTokenCount: 2300, thoughtsTokenCount: 14 } }) })
  } }
}
test('owner login blocks until configured; wrong identity, tamper, and expiry fail', () => {
  assert.equal(configured({}), false); assert.equal(authenticated({ headers: {} }, {}), false)
  assert(verifyPassword(testEnv.OWNER_EMAIL, password, testEnv)); assert(!verifyPassword('another@example.invalid', password, testEnv))
  const token = sessionToken(testEnv, 1000)
  assert(authenticated({ headers: { cookie: `workspace_session=${token}` } }, testEnv, 2000))
  assert(!authenticated({ headers: { cookie: `workspace_session=${token}tamper` } }, testEnv, 2000))
  assert(!authenticated({ headers: { cookie: `workspace_session=${token}` } }, testEnv, 9 * 3600000))
})
test('all private actions reject unsigned requests; Vercel private page redirects', async () => {
  const handler = makeHandler({ env: testEnv, store: new FakeStore() })
  for (const action of ['profile', 'profile-history', 'applications', 'history&id=x', 'usage', 'download&id=x', 'save', 'tailor', 'interview', 'feedback', 'logout']) {
    const post = ['save', 'tailor', 'interview', 'feedback', 'logout'].includes(action)
    const result = await invoke(handler, req(action, post ? {} : undefined, false)); assert.equal(result.status, 401, action)
    assert.equal(result.headers['Cache-Control'], 'private, no-store, max-age=0')
  }
  const page = await invoke(handler, req('page&path=documents', undefined, false)); assert.equal(page.status, 302); assert.equal(page.headers.Location, '/admin/login')
  const origin = await invoke(handler, req('save', {}, true, 'https://attacker.invalid')); assert.equal(origin.status, 403)
  const blocked = await invoke(makeHandler({ env: {}, store: new FakeStore() }), req('login', { email: testEnv.OWNER_EMAIL, password }, false)); assert.equal(blocked.status, 403)
})
test('only configured owner can login; password not returned; persistent login throttling', async () => {
  const handler = makeHandler({ env: testEnv, store: new FakeStore() })
  const wrong = await invoke(handler, req('login', { email: 'other@example.invalid', password }, false)); assert.equal(wrong.status, 401)
  const good = await invoke(handler, req('login', { email: testEnv.OWNER_EMAIL, password }, false)); assert.equal(good.status, 200); assert.match(good.headers['Set-Cookie'], /HttpOnly; SameSite=Strict/); assert(!good.body.includes(password))
  for (let i = 0; i < 10; i++) await invoke(handler, req('login', { email: testEnv.OWNER_EMAIL, password: 'wrong' }, false))
  const throttled = await invoke(handler, req('login', { email: testEnv.OWNER_EMAIL, password }, false)); assert.equal(throttled.status, 429)
})
test('schema validity is independent of factual ID/evidence validation', () => {
  const p = seedProfile(); validateProfile(p)
  const c = standard(p); contentSchema.parse(c); validateReferences(c, p)
  assert.throws(() => validateReferences({ ...c, narrativeClaimIds: ['invented'] }, p), /Narrative references/)
  c.skillIds = ['invented-skill']; assert.throws(() => validateReferences(c, p), /Unapproved/)
  c.skillIds = []; c.requirements = [{ requirement: 'React', status: 'Supported', explanation: 'Test', claimIds: ['project-munlink'], evidenceIds: ['credential-1'] }]
  contentSchema.parse(c); assert.throws(() => validateReferences(c, p), /does not support/)
  p.claims[0].evidenceIds = ['unknown']; assert.throws(() => validateProfile(p), /Unknown evidence/)
})
test('saved applications retain immutable profiles, content versions and optimistic conflict checks', async () => {
  const store = new FakeStore(); const handler = makeHandler({ env: testEnv, store })
  const first = await invoke(handler, req('save', application())); assert.equal(first.status, 200)
  const a = first.json.application
  const changed = { ...a, content: { ...a.content, summary: 'Owner edited summary for this application.' } }
  const { id, revision, input, content, profileSnapshot, status, notes, appliedDate, interview, feedback, template, source } = changed
  const body = { id, revision, input, content, profileSnapshot, status, notes, appliedDate, interview, feedback, template, source }
  const second = await invoke(handler, req('save', body)); assert.equal(second.status, 200); assert.notEqual(second.json.application.documentVersion, a.documentVersion)
  const stale = await invoke(handler, req('save', body)); assert.equal(stale.status, 409)
  const history = await invoke(handler, req(`history&id=${a.id}`)); assert.equal(history.json.versions.length, 2); assert.equal(history.json.versions[1].content.summary, a.content.summary)
  const altered = structuredClone(body); altered.revision++; altered.profileSnapshot.phone = 'changed'; assert.equal((await invoke(handler, req('save', altered))).status, 409)
  const unknownDownload = await invoke(handler, req('download&id=not-a-uuid')); assert.equal(unknownDownload.status, 400)
})
test('saved AI result reuse, no secret/contact prompt data, no tools, minimal thinking', async () => {
  const a = application(); const store = new FakeStore(); const mock = provider(a.content)
  a.input.jobDescription += ` ${a.profileSnapshot.phone} ${a.profileSnapshot.email} ${testEnv.GEMINI_API_KEY}`
  const args = { kind: 'tailor', input: a.input, profile: a.profileSnapshot, store, env: testEnv, transport: mock.transport }
  const first = await generate(args); const second = await generate(args)
  assert.equal(first.cached, false); assert.equal(second.cached, true); assert.equal(mock.generations, 1)
  const body = mock.calls.find(c => c.url.endsWith(':generateContent')).body
  assert.equal(body.generationConfig.thinkingConfig.thinkingLevel, 'minimal'); assert.equal(body.tools, undefined)
  const prompt = JSON.stringify(body)
  for (const secret of [a.profileSnapshot.name, a.profileSnapshot.email, a.profileSnapshot.phone, testEnv.GEMINI_API_KEY, a.profileSnapshot.portrait]) assert(!prompt.includes(secret), secret)
  await generate({ ...args, input: { ...a.input, role: 'Changed' } }); assert.equal(mock.generations, 2)
})
test('parallel simulated reservations enforce five attempts across feature types and fresh handlers', async () => {
  const a = application(); const store = new FakeStore(); const mock = provider(a.content)
  const results = await Promise.allSettled(Array.from({ length: 15 }, (_, i) => generate({ kind: 'tailor', input: { ...a.input, company: `Company ${i}` }, profile: a.profileSnapshot, store, env: testEnv, transport: mock.transport })))
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 5); assert.equal(mock.generations, 5)
  const u = await usage(store, testEnv); assert.equal(u.requestsUsed, 5); assert.equal(u.reservedTokens, 20000); assert.equal(u.reportedTokens, 11500); assert.equal(u.thinkingTokens, 70)
  await assert.rejects(generate({ kind: 'interview', input: a.input, profile: a.profileSnapshot, store, env: testEnv, transport: mock.transport }), /allowance exhausted/)
  await assert.rejects(generate({ kind: 'feedback', input: a.input, profile: a.profileSnapshot, store, env: testEnv, transport: mock.transport }), /allowance exhausted/)
})
test('duplicate parallel input produces one generation, shared token ceiling cannot be exceeded', async () => {
  const a = application(); const store = new FakeStore(); const mock = provider(a.content)
  const args = { kind: 'tailor', input: a.input, profile: a.profileSnapshot, store, env: testEnv, transport: mock.transport }
  const same = await Promise.allSettled([generate(args), generate(args), generate(args)])
  assert.equal(mock.generations, 1); assert.equal(same.filter(r => r.status === 'fulfilled').length, 1)
  const capped = new FakeStore()
  const results = await Promise.allSettled(Array.from({ length: 5 }, (_, i) => generate({ ...args, store: capped, env: { ...testEnv, AI_DAILY_TOKENS: '8000' }, input: { ...a.input, role: `Role ${i}` } })))
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 2)
})
test('failed and malformed attempts count, missing usage reserves full exposure, quota halts retries', async () => {
  const a = application()
  for (const options of [{ malformed: true }, { finish: 'MAX_TOKENS' }, { fail: 500 }]) {
    const store = new FakeStore(); const mock = provider(a.content, options)
    await assert.rejects(generate({ kind: 'tailor', input: a.input, profile: a.profileSnapshot, store, env: testEnv, transport: mock.transport }))
    assert.equal(mock.generations, 1); assert.equal((await usage(store, testEnv)).requestsUsed, 1); assert.equal((await usage(store, testEnv)).reservedTokens, 4000)
  }
  const store = new FakeStore(); const mock = provider(a.content, { fail: 429 }); const args = { kind: 'tailor', input: a.input, profile: a.profileSnapshot, store, env: testEnv, transport: mock.transport }
  await assert.rejects(generate(args)); await assert.rejects(generate(args), /allowance exhausted/); assert.equal(mock.generations, 1)
  const missing = new FakeStore(); await generate({ ...args, store: missing, transport: provider(a.content, { missingUsage: true }).transport }); assert.equal((await usage(missing, testEnv)).reservedTokens, 4000); assert.equal((await usage(missing, testEnv)).usageReports, 0)
})
test('unconfigured AI and overlong input do not generate; storage never falls back to memory', async () => {
  const a = application(); const mock = provider(a.content, { inputTokens: 4001 }); const args = { kind: 'tailor', input: a.input, profile: a.profileSnapshot, store: new FakeStore(), env: testEnv, transport: mock.transport }
  await assert.rejects(generate(args), /Shorten/); assert.equal(mock.generations, 0)
  await assert.rejects(generate({ ...args, env: { ...testEnv, GEMINI_API_KEY: '' } }), /disabled/)
  await assert.rejects(new Store({}).get('profile'), /not configured/)
  const preview = new Store({ WORKSPACE_NAMESPACE: 'preview' }); const production = new Store({ WORKSPACE_NAMESPACE: 'production' })
  assert.equal(preview.key('usage:2026-11-12'), production.key('usage:2026-11-12'))
  assert.notEqual(preview.key('profile'), production.key('profile'))
  assert.equal(dayWindow(new Date('2026-11-12T23:59:59Z')).reset, '2026-11-13T00:00:00.000Z')
})
test('three required PDFs, original photo, optional ZIP contents, edits and long wrapping fixtures', async () => {
  mkdirSync('output/workspace-tests', { recursive: true })
  const a = application(); a.content.summary = 'Owner edited preview marker. ' + a.content.summary
  for (const kind of ['cv', 'photo', 'ats']) {
    const pdf = await createPdf(a, kind); assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
    writeFileSync(`output/workspace-tests/${kind}.pdf`, pdf)
  }
  let files = unzipSync(await createPack(a)); assert.equal(Object.keys(files).length, 3)
  a.input.coverLetter = true; a.input.email = true; a.content.coverLetter = 'I am applying for the role described in the supplied job description. My verified project work includes MunLink.'; a.content.email = 'Hello, please find my application pack attached.'
  const zip = await createPack(a); writeFileSync('output/workspace-tests/pack.zip', zip); files = unzipSync(zip); assert.equal(Object.keys(files).length, 5)
  a.input.role = 'Application Development and Integration Support Associate with a Long Target Headline'; a.input.company = 'Fictional company used only for layout testing'
  a.content.summary = 'Extended but factual owner-edited preview text. '.repeat(18)
  a.template = 'Compact'
  for (const kind of ['cv', 'photo', 'ats']) writeFileSync(`output/workspace-tests/long-${kind}.pdf`, await createPdf(a, kind))
})
