import PDFDocument from 'pdfkit'
import { zipSync, strToU8 } from 'fflate'
import { readFileSync } from 'node:fs'
import { approved } from './domain.mjs'

export function filename(application, suffix) {
  return [application.profileSnapshot.name, application.input.role, application.input.company, suffix].filter(Boolean).join('-').normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').slice(0, 190)
}
export function createPdf(application, kind) {
  const p = application.profileSnapshot; const c = application.content
  const concise = kind !== 'cv'; const compact = application.template === 'Compact'
  const size = compact ? 10 : 10.5
  const doc = new PDFDocument({ size: 'A4', margins: { top: 48, bottom: 48, left: 48, right: 48 }, bufferPages: true, info: { Title: `${p.name} - ${kind}`, Author: p.name } })
  const chunks = []
  const completed = new Promise((resolve, reject) => { doc.on('data', chunk => chunks.push(chunk)); doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject) })
  const width = doc.page.width - 96
  function line(value, opts = {}) { doc.fillColor('black').font('Helvetica').fontSize(size).text(value, { width, lineGap: 2, ...opts }) }
  function heading(value) {
    if (doc.y > doc.page.height - 90) doc.addPage()
    doc.moveDown(.5); doc.fillColor('black').font('Helvetica-Bold').fontSize(size).text(value.toUpperCase(), { width }); doc.moveDown(.25)
  }
  function claim(item, truncate = false) {
    if (doc.y > doc.page.height - 140) doc.addPage()
    doc.font('Helvetica-Bold').fontSize(size).fillColor('black').text(item.title, { width, lineGap: 2 })
    const paragraphs = (truncate && item.resumeDetail ? item.resumeDetail : item.detail).split('\n').filter(Boolean)
    for (const [i, detail] of (truncate && !item.resumeDetail ? paragraphs.slice(0, 3) : paragraphs).entries()) line(`${i > 0 || item.category === 'project' ? '- ' : ''}${detail}`)
    doc.moveDown(.45)
  }
  const startY = doc.y
  if (kind === 'photo') {
    // Use the original portrait, not a substituted or AI-generated likeness.
    doc.image(readFileSync(new URL('../public/images/paul-john-antigo.jpg', import.meta.url)), 48, startY, { fit: [68, 82], align: 'center', valign: 'center' })
    doc.x = 132
  }
  const headerX = kind === 'photo' ? 132 : 48
  doc.font('Helvetica-Bold').fontSize(20).fillColor('black').text(p.name, headerX, startY, { width: width - (headerX - 48) })
  if (application.input.role) doc.font('Helvetica').fontSize(11).text(`Target role: ${application.input.role}`, { width: width - (headerX - 48) })
  doc.fontSize(9).text(p.location, { width: width - (headerX - 48) })
  doc.text(p.email, { link: `mailto:${p.email}`, underline: false, width: width - (headerX - 48) })
  doc.text(p.phone, { link: `tel:${p.phone}`, underline: false, width: width - (headerX - 48) })
  doc.text(p.portfolio, { link: p.portfolio, underline: false, width: width - (headerX - 48) })
  doc.y = Math.max(doc.y, startY + (kind === 'photo' ? 92 : 0)); doc.x = 48
  if (kind === 'letter') {
    heading('Application letter'); if (application.input.company) line(application.input.company)
    doc.moveDown(); line(c.coverLetter); doc.moveDown(); line(p.name)
  } else {
    const claims = approved(p)
    heading('Profile'); line(c.summary)
    const skills = claims.filter(i => i.category === 'skill' && c.skillIds.includes(i.id))
    if (skills.length) { heading('Skills'); line(skills.map(s => s.title).join(' | ')) }
    heading('Education'); claims.filter(i => i.category === 'education' && (!concise || i.id !== 'education-shs')).forEach(i => claim(i))
    heading('Experience'); claims.filter(i => i.category === 'employment').forEach(i => claim(i))
    const projects = claims.filter(i => i.category === 'project' && c.projectIds.includes(i.id))
    if (projects.length) { heading('Projects'); projects.forEach(i => claim(i, concise)) }
    const credentials = claims.filter(i => i.category === 'credential')
    if (credentials.length) {
      heading('Credentials - course completion')
      credentials.forEach(i => {
        const e = p.evidence.find(e => i.evidenceIds.includes(e.id))
        if (concise) {
          // A concise standard heading and flowing text keep the ATS layout single-column.
          line(i.title, e ? { link: new URL(e.url, p.portfolio).href, underline: false } : {})
          line(i.detail.replace(' | Certificate of Course Completion', '').replace(' | Certificate of Completion', '')); doc.moveDown(.2)
        } else {
          claim(i)
          if (e) { const link = new URL(e.url, p.portfolio).href; line('View credential', { link, underline: false }); doc.moveDown(.2) }
        }
      })
    }
    for (const category of concise ? ['availability'] : ['research', 'recognition', 'availability']) {
      const items = claims.filter(i => i.category === category)
      if (items.length) { heading(category); items.forEach(i => claim(i)) }
    }
    if (!concise) {
      heading('Selected evidence')
      const used = new Set(claims.flatMap(i => i.evidenceIds))
      p.evidence.filter(e => used.has(e.id)).forEach(e => line(e.label, { link: new URL(e.url, p.portfolio).href, underline: false }))
    }
  }
  const pages = doc.bufferedPageRange()
  for (let i = pages.start; i < pages.start + pages.count; i++) {
    doc.switchToPage(i)
    const bottom = doc.page.margins.bottom
    doc.page.margins.bottom = 0
    doc.font('Helvetica').fontSize(8).fillColor('black').text(`${p.name} | ${i + 1} / ${pages.count}`, 48, doc.page.height - 32, { width, lineBreak: false, align: 'right' })
    doc.page.margins.bottom = bottom
  }
  doc.end()
  return completed
}
export async function createPack(application) {
  const files = {}
  for (const [kind, suffix] of [['cv', 'CV.pdf'], ['photo', 'Photo-Resume.pdf'], ['ats', 'ATS-Resume.pdf']]) files[filename(application, suffix)] = await createPdf(application, kind)
  if (application.input.coverLetter) files[filename(application, 'Cover-Letter.pdf')] = await createPdf(application, 'letter')
  if (application.input.email) files[filename(application, 'Application-Email.txt')] = strToU8(application.content.email)
  return zipSync(files)
}
