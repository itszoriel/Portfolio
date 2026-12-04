import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { HttpError } from './store.mjs'

const text = z.string().trim().max(5000)
const short = z.string().trim().max(250)
const ids = z.array(z.string().max(100)).max(80)
export const evidenceSchema = z.object({ id: short.min(1), label: short.min(1), url: z.string().max(2000).refine(s => s.startsWith('/') && !s.startsWith('//') || /^https:\/\//.test(s), 'Use a local path or HTTPS link') }).strict()
export const claimSchema = z.object({ id: short.min(1), category: z.enum(['education', 'employment', 'project', 'skill', 'credential', 'research', 'recognition', 'availability']), title: short.min(1), detail: text.min(1), resumeDetail: z.string().max(2000).optional(), evidenceIds: ids, approved: z.boolean(), reviewNote: text }).strict()
export const profileSchema = z.object({ version: short, name: short.min(1), email: z.string().email(), phone: short, location: short, portfolio: z.string().url(), portrait: z.literal('/images/paul-john-antigo.jpg'), summary: text, claims: z.array(claimSchema).max(180), evidence: z.array(evidenceSchema).max(120) }).strict()
export const inputSchema = z.object({ role: short, company: short, type: z.enum(['Internship/OJT', 'Entry-Level Employment', 'General Application']), jobLink: z.string().max(2000).refine(s => !s || /^https?:\/\//.test(s)), jobDescription: text, companyInformation: text, instructions: text, coverLetter: z.boolean(), email: z.boolean() }).strict()
export const requirementSchema = z.object({ requirement: short.min(1), status: z.enum(['Supported', 'Partially supported', 'Gap or needs confirmation']), explanation: z.string().max(700), claimIds: ids, evidenceIds: ids }).strict()
export const contentSchema = z.object({ summary: z.string().max(900), narrativeClaimIds: ids, skillIds: ids, projectIds: ids, coverLetter: z.string().max(3500), email: z.string().max(1800), requirements: z.array(requirementSchema).max(15) }).strict()
export const interviewSchema = z.object({ questions: z.array(z.object({ question: z.string().max(500), talkingPoints: z.array(z.string().max(450)).min(1).max(3), claimIds: ids }).strict()).length(5) }).strict()
export const feedbackSchema = z.object({ feedback: z.string().max(1800), claimIds: ids }).strict()
export const statuses = ['Draft', 'Ready', 'Applied', 'Interview', 'Offer', 'Closed']
export const saveSchema = z.object({ id: z.string().uuid().optional(), revision: z.number().int().min(0), input: inputSchema, content: contentSchema, profileSnapshot: profileSchema, status: z.enum(statuses), notes: text, appliedDate: z.string().max(10), interview: interviewSchema.nullable(), feedback: feedbackSchema.nullable(), template: z.enum(['Classic', 'Compact']), source: z.string().max(150) }).strict()

export function validateProfile(value) {
  const p = profileSchema.parse(value)
  const unique = values => new Set(values).size === values.length
  if (!unique(p.claims.map(c => c.id)) || !unique(p.evidence.map(e => e.id))) throw new HttpError(400, 'Duplicate profile identifiers.')
  const evidence = new Set(p.evidence.map(e => e.id))
  for (const c of p.claims) {
    if (c.evidenceIds.some(id => !evidence.has(id))) throw new HttpError(400, `Unknown evidence in ${c.id}.`)
    if (c.approved && !c.evidenceIds.length) throw new HttpError(400, `Approved claim ${c.id} needs evidence.`)
  }
  return p
}
export function approved(p) { return p.claims.filter(c => c.approved && c.evidenceIds.length) }
export function validateReferences(content, p) {
  const claims = new Map(approved(p).map(c => [c.id, c]))
  const evidence = new Set(p.evidence.map(e => e.id))
  if (content.narrativeClaimIds?.some(id => !claims.has(id))) throw new HttpError(422, 'Narrative references unknown or unapproved claims.')
  if (content.summary?.trim() && !content.narrativeClaimIds?.length) throw new HttpError(422, 'Narrative wording needs approved supporting claim identifiers.')
  for (const [key, category] of [['skillIds', 'skill'], ['projectIds', 'project']]) {
    if (content[key]?.some(id => claims.get(id)?.category !== category)) throw new HttpError(422, `Unapproved or incorrect ${key}.`)
  }
  const rows = content.requirements || content.questions || [content]
  for (const row of rows) {
    if (row.claimIds?.some(id => !claims.has(id)) || row.evidenceIds?.some(id => !evidence.has(id))) throw new HttpError(422, 'AI response references unknown or unapproved evidence.')
    const linked = new Set((row.claimIds || []).flatMap(id => claims.get(id)?.evidenceIds || []))
    if (row.evidenceIds?.some(id => !linked.has(id))) throw new HttpError(422, 'Evidence does not support the referenced claims.')
    if (row.status === 'Supported' && (!row.claimIds.length || !row.evidenceIds.length)) throw new HttpError(422, 'Supported requirements need profile evidence.')
  }
  return content
}
export const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
export function seedProfile() {
  return validateProfile(JSON.parse(readFileSync(new URL('./data/master-profile.json', import.meta.url), 'utf8')))
}
export function standard(p) {
  return { summary: p.summary, narrativeClaimIds: approved(p).filter(c => ['education', 'employment', 'project'].includes(c.category)).map(c => c.id), skillIds: approved(p).filter(c => c.category === 'skill').map(c => c.id), projectIds: approved(p).filter(c => c.category === 'project').map(c => c.id), coverLetter: '', email: '', requirements: [] }
}
export function compactProfile(p, reference = '') {
  // Contact info, identity, portrait and review notes never enter this payload.
  const all = approved(p)
  const words = reference.toLowerCase()
  const skills = all.filter(c => c.category === 'skill').sort((a, b) => Number(words.includes(b.title.toLowerCase())) - Number(words.includes(a.title.toLowerCase()))).slice(0, 16)
  const selected = all.filter(c => c.category !== 'skill').concat(skills)
  const evidence = new Set(selected.flatMap(c => c.evidenceIds))
  return { version: p.version, claims: selected.map(({ id, category, title, detail, resumeDetail, evidenceIds }) => ({ id, category, title, detail: resumeDetail || detail, evidenceIds })), evidence: p.evidence.filter(e => evidence.has(e.id)).map(({ id, label }) => ({ id, label })) }
}
