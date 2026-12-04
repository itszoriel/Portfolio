export type Claim = { id: string; category: string; title: string; detail: string; resumeDetail?: string; evidenceIds: string[]; approved: boolean; reviewNote: string }
export type Profile = { version: string; name: string; email: string; phone: string; location: string; portfolio: string; portrait: string; summary: string; claims: Claim[]; evidence: { id: string; label: string; url: string }[] }
export type Input = { role: string; company: string; type: string; jobLink: string; jobDescription: string; companyInformation: string; instructions: string; coverLetter: boolean; email: boolean }
export type Requirement = { requirement: string; status: string; explanation: string; claimIds: string[]; evidenceIds: string[] }
export type Content = { summary: string; narrativeClaimIds: string[]; skillIds: string[]; projectIds: string[]; coverLetter: string; email: string; requirements: Requirement[] }
export type Interview = { questions: { question: string; talkingPoints: string[]; claimIds: string[] }[] }
export type Feedback = { feedback: string; claimIds: string[] }
export type Application = { id?: string; revision: number; input: Input; content: Content; profileSnapshot: Profile; status: string; notes: string; appliedDate: string; interview: Interview | null; feedback: Feedback | null; template: string; source: string; documentVersion?: string; createdAt?: string; updatedAt?: string }
export type Usage = { requestsUsed: number; requests: number; input: number; output: number; daily: number; reservedTokens: number; reportedTokens: number; thinkingTokens: number; usageReports: number; reset: string; model: string; providerBlocked: boolean }
export const statuses = ['Draft', 'Ready', 'Applied', 'Interview', 'Offer', 'Closed']
export const emptyInput: Input = { role: '', company: '', type: 'General Application', jobLink: '', jobDescription: '', companyInformation: '', instructions: '', coverLetter: false, email: false }
export function standardContent(p: Profile): Content { return { summary: p.summary, narrativeClaimIds: p.claims.filter(c => c.approved && ['education', 'employment', 'project'].includes(c.category)).map(c => c.id), skillIds: p.claims.filter(c => c.approved && c.category === 'skill').map(c => c.id), projectIds: p.claims.filter(c => c.approved && c.category === 'project').map(c => c.id), coverLetter: '', email: '', requirements: [] } }
