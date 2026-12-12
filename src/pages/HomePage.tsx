import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, MapPin, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { credentials, emailAddress, exploring, homeDescription, homeTitle, personName, phoneNumber, profile, projectUrl, skillGroups, socialLinks } from '../content'
import { Footer } from '../components/Footer'
import { PageMetadata } from '../components/PageMetadata'
import { Reveal } from '../components/Reveal'
import { ResumePicker } from '../components/ResumePicker'
import { SectionHeading } from '../components/SectionHeading'
import { SocialLink } from '../components/SocialLink'

const munlinkFeatures = [
  'Resident web app and separate staff portal',
  'Scoped to the 13 municipalities of Zambales',
  'Identity verification with ID and selfie review',
  'Document requests, payments, and claim tracking',
  'PDF generation and QR verification',
  'Benefit programs, announcements, and problem reports',
  'Community marketplace and email/SMS notifications',
  'Private ID storage with logged, role-scoped access',
]

const projectStack = profile.project.stack

function MoreToggle({ show, hide }: { show: string; hide: string }) {
  return <summary><span className="more-show">{show}</span><span className="more-hide">{hide}</span><Plus size={16} aria-hidden="true" /></summary>
}

const roleLinks = [
  { title: 'Application Development', href: '/roles/application-development' },
  { title: 'IT Support', href: '/roles/it-support' },
  { title: 'Data and Analytics', href: '/roles/data-and-analytics' },
]

export function HomePage() {
  return (
    <>
      <PageMetadata
        title={homeTitle}
        description={homeDescription}
        path="/"
      />
      <main id="main-content">
        <section className="hero" id="top">
          <div className="hero-copy">
            <Reveal className="hero-kicker">
              <h1 className="hero-name">{personName}</h1><i /><span className="hero-location">Taltal, Masinloc, Zambales, PH</span>
            </Reveal>
            <Reveal className="hero-title-wrap">
              <p className="hero-statement">
                Learning, building,<br />
                <span>&amp; figuring things out.</span>
              </p>
            </Reveal>
            <Reveal className="hero-intro">
              <p className="hero-role">Computer Science Student<br /> Technology & Software</p>
              <div>
                <p>I enjoy learning how technology can be used to solve practical problems — whether through software, data, systems, or simply understanding how things work.</p>
                <p className="student-note">BS Computer Science at President Ramon Magsaysay State University, <br/> 2023–2027.</p>
              </div>
            </Reveal>
            <Reveal className="hero-actions">
              <a className="button primary-button" href="#projects">View my work <ArrowDownRight size={17} /></a>
              <ResumePicker />
            </Reveal>
            <Reveal className="hero-bottom">
              <div className="status"><i /><span>Incoming intern at FocusLab-Tech Corp. Still learning and building.</span></div>
              <div className="hero-socials">
                <SocialLink label="GitHub" href={socialLinks.github} compact />
                <SocialLink label="LinkedIn" href={socialLinks.linkedin} compact />
                <SocialLink label="Instagram" href={socialLinks.instagram} compact />
              </div>
            </Reveal>
          </div>

          <Reveal className="portrait-column">
            <figure className="portrait">
              <img src="/images/paul-john-antigo.jpg" alt={`Portrait of ${personName}, Computer Science student`} width="960" height="958" decoding="async" fetchPriority="high" />
              <figcaption><span>Current Profile</span><span> / 2026</span></figcaption>
            </figure>
            <div className="location-note"><MapPin size={14} /><span>Based in Philippines</span></div>
          </Reveal>
        </section>

        <section className="section credentials-section" id="credentials" aria-label="Earned credentials">
          <SectionHeading number="01" title="Earned credentials" description="Completed courses in data, AI, cybersecurity, and user experience." />
          <div className="credential-list">
            {credentials.map((credential) => (
              <article className="credential-card" key={credential.title}>
                <div className="credential-main">
                  <span className="credential-type">{credential.type}</span>
                  <h3>{credential.title}</h3>
                  {credential.kicker && <p className="credential-course">{credential.kicker}</p>}
                  <p className="credential-issuer">{credential.issuer}</p>
                </div>
                <div className="credential-meta">
                  <span>Completed <time dateTime={credential.completed}>{credential.date}</time></span>
                  <a className="credential-link" href={credential.credentialUrl} target="_blank" rel="noreferrer" aria-label={`View ${credential.title} certificate (PDF)`}>
                    View certificate <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
          <p className="credential-note">These are earned course-completion certificates. TESDA Microsoft courses do not confer Microsoft professional certification.</p>
        </section>

        <section className="section experience-section" id="experience">
          <Reveal><SectionHeading number="02" title="Experience" description="Early workplace experience in technical support and careful data handling." /></Reveal>
          <Reveal className="experience-item">
            <div className="experience-date"><span>{profile.experience.dates}<br />{profile.experience.duration}</span><b>SPES</b></div>
            <div className="experience-content">
              <span className="eyebrow">Special Program for Employment of Students (DOLE)</span>
              <h3>IT Support Assistant <span>— Cisco Department</span></h3>
              <p className="experience-place">NZC Cisco Department · Northern Zambales College, Inc.<br />Masinloc, Zambales, Philippines</p>
              <p>Selected under the Special Program for Employment of Students (SPES) and assigned to the Cisco Department of Northern Zambales College, Inc., supporting the production and processing of official student identification cards.</p>
              <details className="more experience-more">
                <MoreToggle show="Show responsibilities" hide="Hide responsibilities" />
                <div className="more-body">
                  <div className="responsibility-grid">
                    <span>Encoded and validated student information for accurate ID processing</span>
                    <span>Captured and prepared student photographs for identification card production</span>
                    <span>Organized student records and checked information consistency before printing</span>
                    <span>Assisted with the end-to-end ID production workflow, from data preparation to final output</span>
                    <span>Performed quality checks on completed identification cards</span>
                    <span>Assisted with the organized release and distribution of finished student IDs</span>
                  </div>
                  <div className="experience-takeaways">
                    {['Accuracy', 'Responsibility', 'Data handling', 'Technical support', 'Communication', 'Organization'].map((item) => <code key={item}>{item}</code>)}
                  </div>
                </div>
              </details>
            </div>
          </Reveal>
        </section>

        <section className="section skills-section" id="skills">
          <Reveal><SectionHeading number="03" title="What I Work With" description="Tools used in projects, separated from areas I am still exploring." /></Reveal>
          <div className="skill-intro-grid">
            <Reveal><p className="large-copy">I build practical experience by developing features, connecting systems, and testing real workflows. Each project helps me deepen my understanding of the technologies I use.</p></Reveal>
            <Reveal className="skill-legend"><i /><span>Practical project experience</span></Reveal>
          </div>
          <div className="skill-grid">
            {skillGroups.map((group, index) => (
              <Reveal className="skill-group" key={group.title}>
                <div className="skill-group-heading"><span>0{index + 1}</span><h3>{group.title}</h3></div>
                <div className="skill-tags">{group.items.map((item) => <span key={item}>{item}</span>)}</div>
                <Link className="skill-evidence-link" to={group.title.includes('analytics') ? '/roles/data-and-analytics' : group.title.includes('Research') ? '/#about' : '/roles/application-development'}>Explore related evidence<ArrowUpRight className="link-arrow" size={14} aria-hidden="true" /></Link>
              </Reveal>
            ))}
          </div>
          <Reveal className="exploring-row">
            <div><span className="eyebrow">Currently learning / exploring</span><p>Adjacent disciplines that help me build with more context.</p></div>
            <div>{exploring.map((item) => <span key={item}>{item}</span>)}</div>
          </Reveal>
          <Reveal className="exploring-row role-row">
            <div><span className="eyebrow">Explore by role</span><p>The evidence behind these skills, grouped by the kind of role.</p></div>
            <div>{roleLinks.map((role) => <Link key={role.href} to={role.href}>{role.title}<ArrowUpRight className="link-arrow" size={14} aria-hidden="true" /></Link>)}</div>
          </Reveal>
        </section>

        <section className="section project-section" id="projects">
          <Reveal><SectionHeading number="04" title="Selected Work" description="A collection of work and experiences that reflect my curiosity, learning, and growth." /></Reveal>
          <Reveal className="project-heading-row">
            <div>
              <span className="eyebrow">Academic origin / Personal project</span>
              <h3>MunLink</h3>
            </div>
            <span className="project-year">ACTIVE PERSONAL PROJECT</span>
          </Reveal>

          <Reveal className="project-story project-intro">
            <p className="project-lede">An independent civic-technology project that lets Zambales residents request documents, apply for programs, and report problems online, with a separate portal for local-government staff.</p>
            <div className="project-actions">
              <a className="button primary-button" href={projectUrl} target="_blank" rel="noreferrer">Open demo <ArrowUpRight size={17} /></a>
              <Link className="button text-button" to="/work/munlink">Case study <ArrowRight size={17} /></Link>
            </div>
          </Reveal>

          <details className="more project-more">
            <MoreToggle show="Show features and tech stack" hide="Hide features and tech stack" />
            <div className="more-body">
              <div className="project-detail-grid">
                <div className="project-story">
                  <p>MunLink began as a three-person CSE 2 project during my third year. I handled development while my teammates supported testing and debugging. After the course, I continued maintaining and expanding it as a personal project, using AI assistance, documentation, and developer communities for implementation and validation.</p>
                </div>
                <div className="feature-list">
                  {munlinkFeatures.map((feature) => <div key={feature}><Check size={14} /><span>{feature}</span></div>)}
                </div>
              </div>
              <div className="stack-row">
                <span>BUILT WITH</span>
                <div>{projectStack.map((technology) => <code key={technology}>{technology}</code>)}</div>
              </div>
            </div>
          </details>

          <Reveal className="disclaimer">
            <span>Project context</span>
            <p>The current demo is scoped to the 13 municipalities of Zambales, with Region 3 location data retained only for possible future expansion. MunLink is an independent learning project, not an official government service or an LGU deployment.</p>
          </Reveal>

          <Reveal className="also-built">
            <div><span className="eyebrow">Also built</span><h3>Application Workspace</h3></div>
            <p>A private tool inside this portfolio that turns approved facts into tailored CVs and resumes for each application. The public demo uses fictional data and makes no AI requests.</p>
            <Link className="button text-button" to="/work/application-workspace">View demo <ArrowRight size={17} /></Link>
          </Reveal>
        </section>

        <section className="section about-section" id="about">
          <Reveal><SectionHeading number="05" title="A little about me" /></Reveal>
          <div className="about-layout">
            <Reveal className="about-lede"><p>I like figuring things out, trying ideas, and learning from the process of making them work.</p></Reveal>
            <Reveal className="about-copy">
              <p>I&apos;m {personName}, a {profile.education.status.toLowerCase()} at {profile.education.institution}, {profile.education.campus}. I expect to graduate in {profile.education.expectedGraduation}.</p>
              <p>I&apos;m now starting my journey at FocusLab-Tech Corp., where I&apos;ve accepted a five-month internship on the Chief of Staff Team under the Co-Founder&apos;s Office. I&apos;ll be working on software development, project management, process improvement, and technology projects with social impact.</p>
              <details className="more about-more">
                <MoreToggle show="Read my full story" hide="Show less" />
                <div className="more-body">
                  <p>My undergraduate thesis, <cite>Merkle Root Framework for Micro-Credential Verification Authenticity and Gas-Efficient Issuance</cite>, was successfully defended and approved. It compares Merkle root anchoring with per-credential anchoring using Solidity, TypeScript, and Ethereum Sepolia, and includes a proof-of-concept app called MerkleCred. I worked on it as a researcher and developer in a four-member team.</p>
                  <p>I learn best through hands-on experience. Projects, coursework, and real-world opportunities have allowed me to explore different areas of technology—from software and databases to data, user experience, security, and emerging technologies.</p>
                  <p>I’m still early in my journey, so I try to stay open-minded about where my interests may lead. What matters most to me right now is building strong fundamentals, learning from experience, and becoming more confident in solving unfamiliar problems.</p>
                  <p>I don’t expect to have everything figured out yet. I’m simply focused on staying curious, improving over time, and finding opportunities where I can contribute while continuing to learn.</p>
                </div>
              </details>
            </Reveal>
          </div>
          <Reveal className="now-panel" id="current-learning">
            <div><span className="live-dot" /><h3>Right now</h3></div>
            <ul>
              <li>Preparing to start my internship at FocusLab-Tech Corp.</li>
              <li>Completing my BS Computer Science degree at PRMSU</li>
              <li>Strengthening my technical and problem-solving fundamentals</li>
              <li>{profile.learning.current}</li>
              <li>{profile.learning.planned}</li>
              <li>Developing personal projects and strengthening my skills through hands-on implementation and testing</li>
              <li>Exploring software, data analytics, cybersecurity, AI, and UX</li>
            </ul>
          </Reveal>
        </section>

        <section className="contact-section" id="contact">
          <Reveal className="contact-top"><h2 className="contact-label">06 / CONTACT</h2><span>OPEN TO COLLABORATIONS</span></Reveal>
          <Reveal><p className="contact-heading">Let’s build<br /><em>something.</em></p></Reveal>
          <div className="contact-grid">
            <Reveal><p>I’m open to collaborations, projects, and conversations where I can contribute, learn from experienced developers, and keep growing as a software engineer.</p></Reveal>
            <Reveal className="contact-links">
              <SocialLink label={emailAddress} href={socialLinks.email} />
              <SocialLink label={phoneNumber} href={socialLinks.phone} />
              <SocialLink label="LinkedIn" href={socialLinks.linkedin} />
              <SocialLink label="GitHub" href={socialLinks.github} />
              <SocialLink label="Instagram" href={socialLinks.instagram} />
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
