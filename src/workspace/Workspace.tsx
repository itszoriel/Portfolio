import { ArrowUpRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { Application, Content, Feedback, Input, Interview, Profile, Requirement, Usage } from './types'
import { emptyInput, standardContent, statuses } from './types'
import './workspace.css'

async function api<T>(action: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/workspace?action=${action}`, { credentials: 'same-origin', cache: 'no-store', ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error + (data.issues ? ` ${data.issues.join(' ')}` : ''))
  return data
}
function Field({ label, value, onChange, multiline = false, type = 'text', maxLength = 5000 }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean; type?: string; maxLength?: number }) {
  return <label className="ws-field"><span>{label}</span>{multiline ? <textarea value={value} onChange={e => onChange(e.target.value)} maxLength={maxLength} rows={5} /> : <input type={type} value={value} onChange={e => onChange(e.target.value)} maxLength={maxLength} />}</label>
}
function fresh(p: Profile): Application { return { revision: 0, input: { ...emptyInput }, content: standardContent(p), profileSnapshot: structuredClone(p), status: 'Draft', notes: '', appliedDate: '', interview: null, feedback: null, template: 'Classic', source: 'Manual / standard profile' } }
function payload(a: Application) {
  const { id, revision, input, content, profileSnapshot, status, notes, appliedDate, interview, feedback, template, source } = a
  return { id, revision, input, content, profileSnapshot, status, notes, appliedDate, interview, feedback, template, source }
}

export function Workspace() {
  const location = useLocation(); const navigate = useNavigate()
  const [session, setSession] = useState<{ authenticated: boolean; configured: boolean } | null>(null)
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [draft, setDraft] = useState<Application | null>(null)
  const [saved, setSaved] = useState<Application[]>([])
  const [usage, setUsage] = useState<Usage | null>(null)
  const [filter, setFilter] = useState('All'); const [search, setSearch] = useState('')
  const [history, setHistory] = useState<Application[]>([])
  const [profileHistory, setProfileHistory] = useState<Profile[]>([])
  const [questionIndex, setQuestionIndex] = useState(0); const [answer, setAnswer] = useState('')
  const [reviewed, setReviewed] = useState(false)
  const [profileJson, setProfileJson] = useState('')
  const [savedFingerprint, setSavedFingerprint] = useState('')
  const login = location.pathname === '/admin/login'
  const editingProfile = (() => {
    try {
      const value = JSON.parse(profileJson) as Profile
      if (!value || !['name', 'email', 'phone', 'location', 'portfolio', 'summary'].every(key => typeof value[key as keyof Profile] === 'string') || !Array.isArray(value.claims) || !Array.isArray(value.evidence)) return null
      if (!value.claims.every(c => c && ['id', 'title', 'detail', 'reviewNote', 'category'].every(key => typeof c[key as keyof typeof c] === 'string') && Array.isArray(c.evidenceIds)) || !value.evidence.every(e => e && typeof e.id === 'string' && typeof e.label === 'string')) return null
      return value
    } catch { return null }
  })()
  const section = location.pathname.split('/')[2] || 'documents'

  useEffect(() => {
    const meta = document.createElement('meta'); meta.name = 'robots'; meta.content = 'noindex,nofollow'; document.head.append(meta)
    document.title = 'Private application workspace | Paul John E. Antigo'
    api<{ authenticated: boolean; configured: boolean }>('session').then(setSession).catch(e => setError(e.message))
    return () => meta.remove()
  }, [])
  useEffect(() => {
    if (session && !session.authenticated && !login) navigate('/admin/login', { replace: true })
    if (session?.authenticated) {
      Promise.all([api<{ profile: Profile }>('profile'), api<{ applications: Application[] }>('applications'), api<Usage>('usage')]).then(([p, a, u]) => {
        setProfile(p.profile); setProfileJson(JSON.stringify(p.profile, null, 2)); setSaved(a.applications); setUsage(u); setDraft(d => d || fresh(p.profile))
      }).catch(e => setError(e.message))
    }
  }, [session, login, navigate])
  async function run(work: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError(''); setNotice('')
    try { await work() } catch (e) { setError(e instanceof Error ? e.message : 'Operation failed.') } finally { setBusy(false) }
  }
  function update(a: Application) { setDraft(a); setReviewed(false) }
  function input(key: keyof Input, value: string | boolean) { if (draft) update({ ...draft, input: { ...draft.input, [key]: value } }) }
  function content(key: keyof Content, value: unknown) { if (draft) update({ ...draft, content: { ...draft.content, [key]: value } }) }
  function load(a: Application) { setDraft(structuredClone(a)); setSavedFingerprint(JSON.stringify(payload(a))); setHistory([]); setReviewed(false); navigate('/admin/documents') }
  async function save(a = draft) {
    if (!a) return
    const result = await api<{ application: Application }>('save', payload(a))
    setDraft(result.application); setSavedFingerprint(JSON.stringify(payload(result.application)))
    setSaved(items => [result.application, ...items.filter(i => i.id !== result.application.id)])
    setNotice('Saved a new content snapshot. Downloading does not change application status.')
    return result.application
  }
  async function generate(kind: string) {
    if (!draft) return
    if (kind === 'tailor') {
      if (profile?.version !== draft.profileSnapshot.version) throw new Error('This application uses a historical profile. Start a new application to tailor against the current master profile.')
      const result = await api<{ content: Content; cached: boolean; key: string }>('tailor', { input: draft.input })
      update({ ...draft, content: result.content, source: result.key, status: 'Draft' })
      setNotice(result.cached ? 'Reused a saved AI result. No generation request.' : 'Generated once. Review the wording and evidence before saving; all exports share this content.')
    } else {
      const a = await save()
      if (!a?.id) return
      if (kind === 'interview') {
        const result = await api<{ content: Interview; cached: boolean }>('interview', { id: a.id })
        await save({ ...a, interview: result.content }); setNotice(result.cached ? 'Reused saved interview preparation.' : 'Five questions generated and saved. Shared AI allowance used.')
      } else {
        const result = await api<{ content: Feedback }>('feedback', { id: a.id, questionIndex, answer })
        await save({ ...a, feedback: result.content }); setNotice('Feedback saved. Shared AI allowance used.')
      }
    }
    setUsage(await api<Usage>('usage'))
  }
  const dirty = !!draft && JSON.stringify(payload(draft)) !== savedFingerprint
  const canDownload = !!draft?.id && !dirty

  if (!session) return <main id="main-content" className="workspace"><p role="status">{error || 'Checking owner access…'}</p></main>
  if (!session.authenticated) return <main id="main-content" className="workspace ws-login">
    <span className="eyebrow">OWNER ACCESS</span><h1>Application workspace</h1><p>Your profile, drafts, and application history in one private place.</p>
    {!session.configured && <div className="ws-alert">Login is blocked until the owner account and server environment are configured. See the repository’s workspace setup guide. No default credentials exist.</div>}
    <form onSubmit={e => { e.preventDefault(); void run(async () => { await api('login', { email, password }); setPassword(''); setSession({ configured: true, authenticated: true }); navigate('/admin/documents') }) }}>
      <label className="ws-field"><span>Owner email</span><input autoComplete="username" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="ws-field"><span>Password</span><input autoComplete="current-password" type="password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      <button disabled={busy || !session.configured}>Sign in</button>
    </form>{error && <p role="alert" className="ws-alert">{error}</p>}<Link to="/">← Portfolio</Link>
  </main>

  return <main id="main-content" className="workspace">
    <div className="ws-title"><div><span className="eyebrow">PRIVATE / OWNER ONLY</span><h1>Application workspace</h1></div><button disabled={busy} onClick={() => void run(async () => { await api('logout', {}); setSession({ configured: true, authenticated: false }); setProfile(null); setDraft(null); setSaved([]); navigate('/admin/login') })}>Sign out</button></div>
    <nav className="ws-nav" aria-label="Workspace">{[['documents', 'Documents'], ['applications', 'Applications'], ['profile', 'My Profile'], ['usage', 'AI Usage']].map(([path, title]) => <Link key={path} aria-current={section === path ? 'page' : undefined} to={`/admin/${path}`}>{title}</Link>)}</nav>
    <div aria-live="polite">{busy && <p>Working…</p>}{notice && <p className="ws-notice">{notice}</p>}</div>{error && <p role="alert" className="ws-alert">{error}</p>}
    {!draft || !profile ? <p>Loading workspace…</p> : <>
      {section === 'documents' && <>
        <div className="ws-toolbar"><h2>{draft.input.company ? `${draft.input.company} / ` : ''}{draft.input.role || 'New application'}</h2><button disabled={busy} onClick={() => { if (!dirty || window.confirm('Discard unsaved draft edits and start a new application?')) { setDraft(fresh(profile)); setSavedFingerprint(''); setHistory([]) } }}>New application</button></div>
        <p className="ws-subtle">Profile {draft.profileSnapshot.version} · {draft.id ? `Revision ${draft.revision}` : 'Unsaved draft'} · {dirty ? 'Unsaved edits' : 'Saved'}</p>
        <div className="ws-grid"><section className="ws-panel"><h3>01 / Application context</h3>
          <Field label="Target role (headline only)" value={draft.input.role} onChange={v => input('role', v)} maxLength={250} />
          <Field label="Company" value={draft.input.company} onChange={v => input('company', v)} maxLength={250} />
          <label className="ws-field"><span>Application type</span><select value={draft.input.type} onChange={e => input('type', e.target.value)}>{['Internship/OJT', 'Entry-Level Employment', 'General Application'].map(t => <option key={t}>{t}</option>)}</select></label>
          <Field label="Job link" type="url" value={draft.input.jobLink} onChange={v => input('jobLink', v)} maxLength={2000} />
          <Field label="Job description (reference material)" value={draft.input.jobDescription} onChange={v => input('jobDescription', v)} multiline />
          <Field label="Verified or supplied company information" value={draft.input.companyInformation} onChange={v => input('companyInformation', v)} multiline />
          <Field label="Additional tailoring instructions" value={draft.input.instructions} onChange={v => input('instructions', v)} multiline />
          <label className="ws-check"><input type="checkbox" checked={draft.input.coverLetter} onChange={e => input('coverLetter', e.target.checked)} />Include cover letter</label>
          <label className="ws-check"><input type="checkbox" checked={draft.input.email} onChange={e => input('email', e.target.checked)} />Include short application email</label>
          <p className="ws-subtle">One request tailors all selected documents and assesses evidence. No browsing. Review job descriptions for personal information before sending. Google’s free tier may use submitted content to improve its products.</p>
          <button disabled={busy} onClick={() => void run(() => generate('tailor'))}>Tailor with Gemini · shared allowance</button>
        </section><section className="ws-panel"><h3>02 / Edit shared content</h3>
          <p>Facts below come from the saved profile. Edit wording and selection here; your master profile and public portfolio stay separate.</p>
          <Field label="Summary" value={draft.content.summary} onChange={v => content('summary', v)} maxLength={900} multiline />
          <label className="ws-field"><span>Claims supporting summary, letter and email (Ctrl/Cmd for multiple)</span><select multiple value={draft.content.narrativeClaimIds} onChange={e => content('narrativeClaimIds', Array.from(e.target.selectedOptions, o => o.value))}>{draft.profileSnapshot.claims.filter(c => c.approved).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
          <p className="ws-subtle">These references must exist and be approved. Review wording against the selected facts; reference validity does not prove that a sentence preserves its meaning.</p>
          <fieldset><legend>Verified skills to include</legend><div className="ws-choices">{draft.profileSnapshot.claims.filter(c => c.approved && c.category === 'skill').map(c => <label className="ws-check" key={c.id}><input type="checkbox" checked={draft.content.skillIds.includes(c.id)} onChange={e => content('skillIds', e.target.checked ? [...draft.content.skillIds, c.id] : draft.content.skillIds.filter(i => i !== c.id))} />{c.title}</label>)}</div></fieldset>
          <fieldset><legend>Verified projects</legend>{draft.profileSnapshot.claims.filter(c => c.approved && c.category === 'project').map(c => <label className="ws-check" key={c.id}><input type="checkbox" checked={draft.content.projectIds.includes(c.id)} onChange={e => content('projectIds', e.target.checked ? [...draft.content.projectIds, c.id] : draft.content.projectIds.filter(i => i !== c.id))} />{c.title}</label>)}</fieldset>
          {draft.input.coverLetter && <Field label="Cover letter (body; your name is added by template)" value={draft.content.coverLetter} onChange={v => content('coverLetter', v)} maxLength={3500} multiline />}
          {draft.input.email && <Field label="Application email" value={draft.content.email} onChange={v => content('email', v)} maxLength={1800} multiline />}
          <label className="ws-field"><span>PDF template</span><select value={draft.template} onChange={e => update({ ...draft, template: e.target.value })}><option>Classic</option><option>Compact</option></select></label>
          <details><summary>Compare with standard content</summary><div className="ws-compare"><div><h4>Standard</h4><p>{draft.profileSnapshot.summary}</p><p>{standardContent(draft.profileSnapshot).skillIds.length} verified skills</p></div><div><h4>Draft</h4><p>{draft.content.summary}</p><p>{draft.content.skillIds.length} selected skills</p></div></div><p>Removed skills: {draft.profileSnapshot.claims.filter(c => c.category === 'skill' && c.approved && !draft.content.skillIds.includes(c.id)).map(c => c.title).join(', ') || 'None'}</p><p>Projects omitted: {draft.profileSnapshot.claims.filter(c => c.category === 'project' && c.approved && !draft.content.projectIds.includes(c.id)).map(c => c.title).join(', ') || 'None'}</p><p>Education, employment titles, dates, responsibilities and credentials are preserved from the snapshot. Optional letter/email are application-specific additions.</p></details>
        </section></div>
        <section className="ws-panel"><div className="ws-toolbar"><h3>03 / Requirements and evidence</h3><button onClick={() => content('requirements', [...draft.content.requirements, { requirement: 'New requirement', status: 'Gap or needs confirmation', explanation: '', claimIds: [], evidenceIds: [] }])} disabled={draft.content.requirements.length >= 15}>Add requirement manually</button></div>
          <p>No ATS score or hiring prediction. These assessments describe the evidence recorded in this profile; you can correct them.</p>
          {draft.content.requirements.map((r, index) => {
            const change = (patch: Partial<Requirement>) => content('requirements', draft.content.requirements.map((item, i) => i === index ? { ...item, ...patch } : item))
            return <article className="ws-requirement" key={index}>
              <Field label="Requirement" value={r.requirement} onChange={v => change({ requirement: v })} maxLength={250} />
              <label className="ws-field"><span>Assessment</span><select value={r.status} onChange={e => change({ status: e.target.value })}>{['Supported', 'Partially supported', 'Gap or needs confirmation'].map(s => <option key={s}>{s}</option>)}</select></label>
              <Field label="Assessment explanation" value={r.explanation} onChange={v => change({ explanation: v })} maxLength={700} multiline />
              <label className="ws-field"><span>Supporting profile claims (Ctrl/Cmd to select multiple)</span><select multiple value={r.claimIds} onChange={e => { const claimIds = Array.from(e.target.selectedOptions, o => o.value); change({ claimIds, evidenceIds: [...new Set(draft.profileSnapshot.claims.filter(c => claimIds.includes(c.id)).flatMap(c => c.evidenceIds))] }) }}>{draft.profileSnapshot.claims.filter(c => c.approved).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
              <div className="ws-links">{r.evidenceIds.map(id => { const e = draft.profileSnapshot.evidence.find(e => e.id === id); return e && <a key={id} href={e.url} target="_blank" rel="noreferrer">{e.label}<ArrowUpRight className="link-arrow" size={14} aria-hidden="true" /></a> })}</div>
              <button onClick={() => content('requirements', draft.content.requirements.filter((_, i) => i !== index))}>Remove requirement</button>
            </article>
          })}
        </section>
        <section className="ws-panel"><h3>04 / Save, preview and download</h3>
          <div className="ws-grid"><label className="ws-field"><span>Application status (manual)</span><select value={draft.status} onChange={e => update({ ...draft, status: e.target.value })}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label><Field label="Date applied (manual)" type="date" value={draft.appliedDate} onChange={v => update({ ...draft, appliedDate: v })} maxLength={10} /></div>
          <Field label="Private notes" value={draft.notes} onChange={v => update({ ...draft, notes: v })} multiline />
          <label className="ws-check"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />I reviewed factual accuracy, optional wording, and evidence. Unsupported profile claims are excluded.</label>
          <div className="ws-actions"><button disabled={busy || !reviewed && draft.status !== 'Draft'} onClick={() => void run(async () => { await save() })}>Save document version</button><button disabled={!draft.id || busy} onClick={() => void run(async () => { const result = await api<{ versions: Application[] }>(`history&id=${draft.id}`); setHistory(result.versions) })}>Version history</button></div>
          {!canDownload && <p>Save the current edits to enable matching PDF previews and downloads. No AI call is needed.</p>}
          {canDownload && <><div className="ws-actions">{[['cv', 'Detailed CV'], ['photo', 'Photo resume'], ['ats', 'ATS resume'], ...(draft.input.coverLetter ? [['letter', 'Cover letter']] : []), ...(draft.input.email ? [['email', 'Email draft']] : []), ['zip', 'Complete ZIP']].map(([kind, title]) => <a className="ws-button" key={kind} href={`/api/workspace?action=download&id=${draft.id}&kind=${kind}`}>{title} ↓</a>)}</div><details><summary>Exact PDF preview (current saved version)</summary><div className="ws-actions">{['cv', 'photo', 'ats'].map(kind => <button key={kind} onClick={() => { const frame = document.getElementById('pdf-preview') as HTMLIFrameElement; frame.src = `/api/workspace?action=download&id=${draft.id}&kind=${kind}&inline=1` }}>{kind.toUpperCase()}</button>)}</div><iframe id="pdf-preview" title="Saved PDF preview" src={`/api/workspace?action=download&id=${draft.id}&kind=ats&inline=1`} className="ws-pdf" /></details></>}
          {history.length > 0 && <ul>{history.map(v => <li key={v.documentVersion}>Revision {v.revision} · {v.updatedAt} · {v.status} · <a href={`/api/workspace?action=download&id=${v.id}&version=${v.documentVersion}&kind=zip`}>Download snapshot ZIP</a></li>)}</ul>}
        </section>
        <section className="ws-panel"><h3>05 / Optional interview preparation</h3><p>Explicit requests only. Generation and answer feedback use the same daily allowance as tailoring.</p><button disabled={busy} onClick={() => void run(() => generate('interview'))}>{draft.interview ? 'Reuse / regenerate preparation' : 'Generate five questions'}</button>
          {draft.interview && <><ol>{draft.interview.questions.map((q, i) => <li key={i}><strong>{q.question}</strong><ul>{q.talkingPoints.map(t => <li key={t}>{t}</li>)}</ul></li>)}</ol><label className="ws-field"><span>Question for feedback</span><select value={questionIndex} onChange={e => setQuestionIndex(Number(e.target.value))}>{draft.interview.questions.map((q, i) => <option key={i} value={i}>{q.question}</option>)}</select></label><Field label="Your answer (sent only when you request feedback)" value={answer} onChange={setAnswer} multiline maxLength={4000} /><button disabled={busy || !answer.trim()} onClick={() => void run(() => generate('feedback'))}>Request one answer review</button>{draft.feedback && <p className="ws-notice">{draft.feedback.feedback}</p>}</>}
        </section>
      </>}
      {section === 'applications' && <>
        <h2>Applications</h2><p>{saved.length} saved applications. Status changes are manual; downloads never imply submission.</p>
        <div className="ws-counts">{statuses.map(s => <button key={s} onClick={() => setFilter(s)}>{s}<strong>{saved.filter(a => a.status === s).length}</strong></button>)}</div>
        <div className="ws-grid"><label className="ws-field"><span>Status filter</span><select value={filter} onChange={e => setFilter(e.target.value)}>{['All', ...statuses].map(s => <option key={s}>{s}</option>)}</select></label><Field label="Search company or role" value={search} onChange={setSearch} /></div>
        <div className="ws-records">{saved.filter(a => (filter === 'All' || a.status === filter) && `${a.input.company} ${a.input.role}`.toLowerCase().includes(search.toLowerCase())).map(a => <article className="ws-panel" key={a.id}><span className="eyebrow">{a.status}</span><h3>{a.input.role || 'General application'}</h3><p>{a.input.company} · {a.input.type}</p><p className="ws-subtle">Updated {a.updatedAt?.slice(0, 10)} · Revision {a.revision} · Applied {a.appliedDate || 'not recorded'}</p><p>{a.notes}</p><button onClick={() => { if (!dirty || window.confirm('Discard unsaved edits and open this saved application?')) load(a) }}>Open saved application</button></article>)}</div>
        <section className="ws-panel"><h3>Repeated requirements in saved applications</h3><p>Exact requirement text, counted once per record. Derived from saved maps; no AI request.</p>{Object.entries(saved.reduce<Record<string, number>>((counts, a) => { new Set(a.content.requirements.map(r => r.requirement.trim().toLowerCase())).forEach(r => { counts[r] = (counts[r] || 0) + 1 }); return counts }, {})).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([r, count]) => <p key={r}>{r}: {count}</p>)}</section>
        <section className="ws-panel"><h3>Repeatedly requested skills with profile evidence</h3><p>Counts each skill linked to a requirement once per saved application. Unmapped requirements appear separately above.</p>{Object.entries(saved.reduce<Record<string, number>>((counts, a) => { const titles = new Set(a.content.requirements.flatMap(r => r.claimIds).map(id => a.profileSnapshot.claims.find(c => c.id === id && c.category === 'skill')?.title).filter((title): title is string => Boolean(title))); titles.forEach(title => { counts[title] = (counts[title] || 0) + 1 }); return counts }, {})).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([title, count]) => <p key={title}>{title}: {count}</p>)}</section>
        <button onClick={() => { const link = document.createElement('a'); const url = URL.createObjectURL(new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' })); link.href = url; link.download = 'private-application-backup.json'; link.click(); URL.revokeObjectURL(url) }}>Export private records as JSON</button>
      </>}
      {section === 'profile' && <>
        <h2>My approved master profile</h2><p>Private changes create a new version. Existing applications retain their snapshots; public portfolio content requires a separate reviewed source change.</p>
        <div className="ws-panel"><div className="ws-profile-heading"><img src={profile.portrait} alt="Original portrait of Paul John E. Antigo" /><div><h3>{profile.name}</h3><p>{profile.version}</p><p>{profile.email} · {profile.phone}</p></div></div>
          <p>{profile.claims.filter(c => c.approved).length} approved claims · {profile.claims.filter(c => !c.approved).length} claims requiring review</p>
          <details open><summary>Claims needing review (excluded from documents)</summary>{profile.claims.filter(c => !c.approved).map(c => <p key={c.id}><strong>{c.title}</strong> — {c.reviewNote}</p>)}</details>
          <p>Edit the structured profile below. Keep claim IDs stable, attach evidence IDs, and approve only claims you can support. Empty or unsupported claims must remain unapproved. This editor is validated on the server.</p>
          {editingProfile && <><div className="ws-grid">{(['name', 'email', 'phone', 'location', 'portfolio'] as const).map(key => <Field key={key} label={key.charAt(0).toUpperCase() + key.slice(1)} value={editingProfile[key]} onChange={value => setProfileJson(JSON.stringify({ ...editingProfile, [key]: value }, null, 2))} />)}</div><Field label="Approved standard summary" value={editingProfile.summary} multiline onChange={value => setProfileJson(JSON.stringify({ ...editingProfile, summary: value }, null, 2))} />
          <h3>Claims and evidence approval</h3>{editingProfile.claims.map((claim, index) => {
            const edit = (patch: Partial<typeof claim>) => setProfileJson(JSON.stringify({ ...editingProfile, claims: editingProfile.claims.map((c, i) => i === index ? { ...c, ...patch } : c) }, null, 2))
            return <details key={claim.id}><summary>{claim.approved ? 'Approved' : 'Needs review'} · {claim.category} · {claim.title}</summary><Field label="Title (preserve actual employment titles)" value={claim.title} onChange={value => edit({ title: value })} maxLength={250} /><Field label="Verified details" value={claim.detail} onChange={value => edit({ detail: value })} multiline /><Field label="Review note" value={claim.reviewNote} onChange={value => edit({ reviewNote: value })} multiline /><label className="ws-field"><span>Evidence (Ctrl/Cmd for multiple)</span><select multiple value={claim.evidenceIds} onChange={e => edit({ evidenceIds: Array.from(e.target.selectedOptions, o => o.value) })}>{editingProfile.evidence.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}</select></label><label className="ws-check"><input type="checkbox" checked={claim.approved} onChange={e => edit({ approved: e.target.checked })} />I reviewed this claim and its evidence; allow it in generated documents</label></details>
          })}</>}
          <details><summary>Advanced structured JSON: add claims and evidence links</summary><label className="ws-field"><span>Structured master profile JSON</span><textarea className="ws-json" value={profileJson} onChange={e => setProfileJson(e.target.value)} rows={25} spellCheck={false} /></label></details>
          <div className="ws-actions"><button disabled={busy} onClick={() => void run(async () => { const result = await api<{ profile: Profile }>('profile', { profile: JSON.parse(profileJson), baseVersion: profile.version }); setProfile(result.profile); setProfileJson(JSON.stringify(result.profile, null, 2)); setNotice('Saved a new master profile version. Start a new application to use it.') })}>Validate and save master profile</button><button disabled={busy} onClick={() => void run(async () => { const result = await api<{ versions: Profile[] }>('profile-history'); setProfileHistory(result.versions) })}>Profile version history</button></div>
          {profileHistory.map(p => <details key={p.version}><summary>{p.version}</summary><pre className="ws-json">{JSON.stringify(p, null, 2)}</pre></details>)}
        </div>
      </>}
      {section === 'usage' && <><h2>Shared AI allowance</h2><button disabled={busy} onClick={() => void run(async () => setUsage(await api<Usage>('usage')))}>Refresh counters</button>{usage && <section className="ws-panel"><div className="ws-counts"><div>Generation attempts<strong>{usage.requestsUsed} / {usage.requests}</strong></div><div>Reserved token budget<strong>{usage.reservedTokens.toLocaleString()} / {usage.daily.toLocaleString()}</strong></div><div>Provider-reported tokens<strong>{usage.reportedTokens.toLocaleString()}</strong></div></div><p>Model: {usage.model} · Thinking: minimal</p><p>Per request: {usage.input} input tokens maximum and {usage.output} generation tokens maximum.</p><p>Thinking tokens reported: {usage.thinkingTokens}. Reliable usage reports: {usage.usageReports} of {usage.requestsUsed} attempts. Missing reports are unavailable, not zero usage.</p><p>Application allowance resets: <time dateTime={usage.reset}>{new Date(usage.reset).toLocaleString()} (UTC midnight)</time>. Google’s provider quota resets separately, at midnight Pacific time.</p><p>Reservations use exact provider-counted input plus maximum generation tokens, including thinking. They remain reserved after failures or missing usage. This conservative budget survives concurrent requests and restarts.</p><p>These are application controls, not a promise of Google’s free allowance. No automatic retries, paid model fallback, browsing, grounding, or background generation.</p>{usage.providerBlocked && <p className="ws-alert">Provider quota reached. Generation is blocked for this application day. Use saved results and manual editing.</p>}</section>}</>}
    </>}
  </main>
}
