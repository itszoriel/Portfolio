// Generates the three general documents served by the portfolio:
// ATS resume (no photo), Philippine resume (photo), and a 3-page CV.
const path = require('path');
const { make } = require('./blocks.cjs');
const OUT = process.argv[2] || '.';
const PHOTO = process.argv[3] || path.join(__dirname, '..', 'photo.jpg');

const SITE = 'https://paul-antigo.vercel.app/';
const CONTACT = [
  [{ text: 'Masinloc, Zambales, Philippines' }, { text: '09511378115', url: 'tel:+639511378115' }, { text: 'Pauljohn.antigo@gmail.com', url: 'mailto:Pauljohn.antigo@gmail.com' }],
  [{ text: 'paul-antigo.vercel.app', url: SITE }, { text: 'linkedin.com/in/paul-john-antigo-708047364', url: 'https://www.linkedin.com/in/paul-john-antigo-708047364/' }, { text: 'github.com/itszoriel', url: 'https://github.com/itszoriel' }],
];
const LOC={ text: 'Masinloc, Zambales, Philippines' }, PH={ text: '09511378115', url: 'tel:+639511378115' }, EM={ text: 'Pauljohn.antigo@gmail.com', url: 'mailto:Pauljohn.antigo@gmail.com' };
const WEB={ text: 'paul-antigo.vercel.app', url: SITE }, LI={ text: 'linkedin.com/in/paul-john-antigo-708047364', url: 'https://www.linkedin.com/in/paul-john-antigo-708047364/' }, GH={ text: 'github.com/itszoriel', url: 'https://github.com/itszoriel' };
const CONTACT_PHOTO = [[LOC, PH, EM], [WEB, GH], [LI]];
const CERTS = [
  { title: 'Data Analytics Essentials', issuer: 'Cisco Networking Academy', date: 'August 29, 2026', url: SITE + 'credentials/data-analytics-essentials.pdf' },
  { title: 'Azure AI Fundamentals', issuer: 'TESDA Online Program', date: 'July 13, 2026', url: SITE + 'credentials/azure-ai-fundamentals.pdf', kicker: 'Microsoft AI course' },
  { title: 'Security, Compliance, and Identity Fundamentals', issuer: 'TESDA Online Program', date: 'July 14, 2026', url: SITE + 'credentials/security-compliance-identity-fundamentals.pdf', kicker: 'Microsoft cybersecurity course' },
  { title: 'Developing Designs for User Experience', issuer: 'TESDA Online Program', date: 'July 15, 2026', url: SITE + 'credentials/developing-designs-for-user-experience.pdf' },
];
const TITLE = 'Software Developer';
const SUMMARY = 'Fourth-year BS Computer Science student and Dean\'s Lister who builds and maintains a live full-stack platform end to end: React and TypeScript, a Python (Flask) REST API, PostgreSQL and deployment. Strong in secure, privacy-aware systems, testing and documentation, and co-author of a blockchain thesis with measured results. Uses AI tools daily to work faster and more creatively, reviewing every output. Available for internship/OJT from December 2026.';
const SPES = {
  dates: '06/2025 – 07/2025', role: 'IT Support Assistant (DOLE SPES, 20 days)', org: 'Cisco Department, Northern Zambales College, Inc.', where: 'Masinloc, Zambales',
};
const MUNLINK_META = 'Python, Flask, SQLAlchemy, PostgreSQL, React, TypeScript, JWT, Docker';
const THESIS_NAME = 'Merkle Root Framework for Micro-Credential Verification';

function certRows(B, labelText, withKicker) {
  const out = [];
  CERTS.forEach((c, i) => {
    out.push(B.row({ left: i === 0 ? labelText : '', runs: [B.link(c.title, c.url, { bold: true })], right: c.date, after: 0, before: i ? 50 : 0 }));
    out.push(B.row({ runs: [B.t((withKicker && c.kicker ? c.kicker + ', ' : '') + c.issuer)], after: 0 }));
  });
  return out;
}

function resume(photo) {
  const B = make({ body: 19 });
  const k = [];
  k.push(...B.header({ name: 'Paul John E. Antigo', title: TITLE, contactLines: photo ? CONTACT_PHOTO : CONTACT, photo }));
  k.push(B.rule(140));
  k.push(B.row({ left: 'Summary', runs: [B.t(SUMMARY)], after: 0 }));

  k.push(B.rule());
  k.push(B.row({ left: 'Projects', runs: [], after: 30 }));
  k.push(B.row({ runs: [B.t('MunLink — Municipal Services Platform', { bold: true }), B.t('  |  '), B.link('Live demo', 'https://munlink-zambales-of1v.onrender.com/')], right: 'Developer & maintainer', after: 0 }));
  k.push(B.row({ runs: [B.meta(MUNLINK_META)], after: 30 }));
  [
    'Built a resident app and staff portal on a shared Flask REST API and PostgreSQL.',
    'Developed document, payment and QR-verified PDF workflows, programs, reports and a marketplace.',
    'Protected resident IDs with private storage, scoped access and logged views of sensitive files.',
    'Maintain a pytest suite for authorization and privacy; recently redesigned and redeployed both apps.',
    'Started as a three-person course project where I handled development; now maintained solo.',
  ].forEach((b) => k.push(B.bullet(b)));
  k.push(B.row({ runs: [B.t(THESIS_NAME + ' Authenticity and Gas-Efficient Issuance', { bold: true })], right: 'Researcher / developer', after: 0, before: 80 }));
  k.push(B.row({ runs: [B.meta('Solidity, TypeScript, Hardhat, Ethereum Sepolia  |  four-member team  |  defended, approved')], after: 30 }));
  [
    'Worked on the TypeScript Merkle library, Solidity contracts and 83 passing tests.',
    'At 1,000 credentials, one Merkle root used 97.3% less gas than the cheapest baseline.',
    'Our app MerkleCred verified 10 credentials on Sepolia and rejected 3 forgeries.',
  ].forEach((b) => k.push(B.bullet(b)));

  k.push(B.rule());
  k.push(B.row({ left: 'Work Experience', runs: [], after: 30 }));
  k.push(B.row({ date: SPES.dates, runs: [B.t(SPES.role, { bold: true })], right: SPES.where, after: 0 }));
  k.push(B.row({ runs: [B.t(SPES.org)], after: 30 }));
  k.push(B.bullet('Encoded and validated student records for IDs, checking consistency before printing.'));
  k.push(B.bullet('Supported the ID workflow: photo capture, Excel records, quality checks and release.'));

  k.push(B.rule());
  k.push(B.row({ left: 'Education', runs: [], after: 30 }));
  k.push(B.row({ date: '2023 – 2027', runs: [B.t('BS Computer Science', { bold: true }), B.t('  (expected graduation: July 2027)')], right: 'Iba, Zambales', after: 0 }));
  k.push(B.row({ runs: [B.t('President Ramon Magsaysay State University  |  Dean\'s Lister, 1st Sem, A.Y. 2023–2024')], after: 0 }));

  k.push(B.rule());
  k.push(...B.skillGrid('Skills', [
    'Python, Flask, SQLAlchemy', 'TypeScript, JavaScript, React',
    'SQL, PostgreSQL, database design', 'REST APIs, JWT, role-based access',
    'HTML, CSS, Tailwind CSS', 'Git, GitHub, Docker, Turborepo',
    'Testing (pytest), debugging', 'Excel, Tableau, data preparation',
    'Solidity, Hardhat', 'AI-assisted development',
  ]));

  k.push(B.rule());
  k.push(...certRows(B, 'Certificates', false));

  return B.doc({ title: 'Resume - Paul John E. Antigo', creator: 'Paul John E. Antigo', children: k });
}

function cv(photo) {
  const B = make({});
  const k = [];
  const section = (name, pageBreak = false) => { k.push(B.rule(pageBreak ? 0 : 60, pageBreak)); return name; };
  k.push(new (require('docx').Paragraph)({ spacing: { after: 60 }, children: [B.t('CURRICULUM VITAE', { size: 18, bold: true })] }));
  k.push(...B.header({ name: 'Paul John E. Antigo', title: TITLE, contactLines: photo ? CONTACT_PHOTO : CONTACT, photo }));

  // Page 1
  section('Profile');
  k.push(B.row({ left: 'Profile', runs: [B.t(SUMMARY)], after: 0 }));
  section('Competencies');
  k.push(...B.skillLines('Technical Skills', [
    ['Languages', 'Python, TypeScript, JavaScript, SQL, Solidity'],
    ['Frontend', 'React, HTML, CSS, Tailwind CSS, Vite'],
    ['Backend & APIs', 'Flask, REST APIs, SQLAlchemy, JWT authentication, role-based access control'],
    ['Data', 'PostgreSQL, relational database design, Supabase Storage, Excel, Tableau, data preparation'],
    ['Testing & quality', 'pytest, manual functional and role-based testing, API and end-to-end checks, debugging'],
    ['Engineering tools', 'Git, GitHub, Docker, Turborepo, VS Code, ReportLab, terminal/CLI, basic Linux'],
    ['Blockchain & research', 'Hardhat, ethers, Ethereum Sepolia, Merkle trees, Keccak-256, gas measurement'],
    ['AI-assisted work', 'Detailed prompting, task breakdown, context management, and validating every output'],
  ]));
  section('Projects');
  k.push(B.row({ left: 'Project Experience', runs: [B.t('MunLink — Municipal Services Platform', { bold: true }), B.t('  |  '), B.link('Live demo', 'https://munlink-zambales-of1v.onrender.com/'), B.t('  |  '), B.link('Staff portal', 'https://munlink-zambales-admin.onrender.com/')], right: 'Developer', after: 0 }));
  k.push(B.row({ runs: [B.meta('Civic-technology learning project  |  ' + MUNLINK_META + ', Supabase Storage, Turborepo')], after: 30 }));
  [
    'Handled development in a three-person CSE 2 team during my third year, with teammates testing and debugging; continued maintaining and expanding the project after the course.',
    'Designed a multi-application architecture: separate resident and staff React apps connected to a shared Flask REST API and PostgreSQL data model.',
    'Implemented resident, barangay, municipal, provincial and super-admin workflows scoped by location, role and permission.',
    'Built resident identity verification (valid ID and selfie), document requests, payments, QR-verified PDF release, benefit programs, announcements, problem reports, notifications and a community marketplace.',
    'Implemented JWT access and refresh tokens, password hashing, rate limiting, audit logging, and private storage for IDs and selfies where every view is logged, in line with the Data Privacy Act of 2012.',
    'Maintain an automated pytest suite covering authorization, location scoping, private file storage, ID privacy and PDF generation, alongside manual role-based, browser and end-to-end testing.',
    'Recently redesigned the resident site and staff portal for clarity and redeployed both; the demo is scoped to the 13 municipalities of Zambales and is not an official LGU deployment.',
  ].forEach((b) => k.push(B.bullet(b)));

  // Page 2
  section('Research', true);
  k.push(B.row({ left: 'Research Experience', runs: [B.t(THESIS_NAME + ' Authenticity and Gas-Efficient Issuance', { bold: true })], after: 0 }));
  k.push(B.row({ runs: [B.meta('Undergraduate thesis, President Ramon Magsaysay State University  |  Researcher / developer, four-member team  |  Defended and approved')], after: 0 }));
  k.push(B.row({ runs: [B.meta('Solidity 0.8.28, TypeScript, Hardhat, ethers, Node.js, Ethereum Sepolia, Keccak-256')], after: 30 }));
  [
    'Co-authored a study that evaluates Merkle root anchoring for TESDA micro-credentials and compares it with per-credential anchoring, with the anchoring technique as the only difference.',
    'Worked on the TypeScript library: length-prefixed, Unicode-normalized record encoding, Keccak-256 hashing with separate leaf and node prefixes, promote-last tree construction, proof generation and verification.',
    'Took part in building the Solidity contracts (MerkleAnchor, BaselineAnchor, shared issuer access control), the 83-test automated suite, gas measurement, documentation and results analysis.',
    'Helped validate the measurements: six integrity checks, 108 observations across four designs from 1 to 3,000 credentials, and 12 values re-measured on live Sepolia that matched exactly.',
    'Anchoring one root cost 48,730 gas at every batch size against 47,712 gas per credential, so batching pays from 2 credentials. At 1,000 credentials it saved 99.9% against the published pattern and 97.3% against the cheapest baseline.',
    'The batched per-credential storage design could not run beyond about 2,631 credentials (block gas limit); one Merkle root anchors any batch in a single transaction and 32 bytes.',
    'Our proof-of-concept app, MerkleCred (issuer, verifier and admin pages), anchored 10 credentials in one Sepolia transaction, verified all 10 at no gas cost and rejected one altered and two fabricated credentials.',
    'Deployed both contracts on Ethereum Sepolia and published their source code; only 32-byte digests go on-chain, never personal data.',
  ].forEach((b) => k.push(B.bullet(b)));
  k.push(B.row({ runs: [B.meta('Adviser: Maria Amelia E. Damian, PhD  |  Panel: Nerissa L. Javier, DIT (chair); John Lenon E. Agatep, MSCS, EdD; Israel M. Cabasug, MSCS')], after: 0, before: 40 }));

  section('Experience');
  k.push(B.row({ left: 'Work Experience', runs: [], after: 30 }));
  k.push(B.row({ date: 'June 4 – July 31, 2025', runs: [B.t(SPES.role, { bold: true })], right: SPES.where, after: 0 }));
  k.push(B.row({ runs: [B.t('Special Program for Employment of Students (SPES), ' + SPES.org)], after: 30 }));
  [
    'Encoded and validated student information for ID processing and checked record consistency before production.',
    'Captured and prepared student photos in Adobe Photoshop and organized records in Microsoft Excel and the school information system.',
    'Supported end-to-end ID production on network-connected PCs and shared storage, covering Grade 7 to college records.',
    'Performed quality checks on finished IDs and assisted with their organized release.',
  ].forEach((b) => k.push(B.bullet(b)));

  section('Education');
  k.push(B.row({ left: 'Education', runs: [], after: 30 }));
  k.push(B.row({ date: '2023 – 2027', runs: [B.t('Bachelor of Science in Computer Science', { bold: true })], right: 'Iba, Zambales', after: 0 }));
  k.push(B.row({ runs: [B.t('President Ramon Magsaysay State University, Iba Campus  |  Expected graduation: July 2027')], after: 60 }));
  k.push(B.row({ date: 'Completed 2023', runs: [B.t('Senior High School — General Academic Strand', { bold: true })], right: 'Masinloc, Zambales', after: 0 }));
  k.push(B.row({ runs: [B.t('Northern Zambales College, Inc., Inhobol, Masinloc')], after: 0 }));

  // Page 3
  section('Certificates', true);
  k.push(...certRows(B, 'Certificates', true));
  section('Recognition');
  [
    ['Dean\'s Lister', '1st Sem, A.Y. 2023–2024', 'BS Computer Science, President Ramon Magsaysay State University'],
    ['First Runner-Up and Best in Music', 'November 21, 2024', 'Festival Dance Competition, PRMSU'],
    ['With Honors (93.44% average)', 'Q1, S.Y. 2022–2023', 'Northern Zambales College, Inc.'],
    ['With Honors, Grade 9', 'Q3, S.Y. 2019–2020', 'Northern Zambales College, Inc.'],
  ].forEach(([a, d, sub], i) => {
    k.push(B.row({ left: i === 0 ? 'Recognition' : '', runs: [B.t(a, { bold: true })], right: d, after: 0, keepNext: true }));
    k.push(B.row({ runs: [B.t(sub)], after: 60 }));
  });
  section('Coursework');
  k.push(...B.skillLines('Relevant Coursework', [
    ['Software & algorithms', 'Data Structures and Algorithms, Object-Oriented Programming, Algorithms and Complexity, Programming Languages, Software Engineering I and II'],
    ['Systems & data', 'Information Management, Operating Systems, Networks and Communications, Computer Architecture and Organization, Probability and Statistics'],
    ['Research & writing', 'CS Thesis Writing I and II, Scientific and Technical Writing'],
    ['In progress', 'Automata Theory and Formal Languages, Information Assurance and Security, Human-Computer Interaction, 600-hour Practicum'],
  ]));
  section('Development');
  k.push(B.row({ left: 'Ongoing Learning', runs: [B.t('Self-directed study of cloud and generative AI fundamentals; continued MunLink development; small projects to learn unfamiliar tools, such as workflow automation.')], after: 0 }));
  section('Additional');
  k.push(B.row({ left: 'Additional', runs: [B.t('Languages: ', { bold: true }), B.t('English and Filipino/Tagalog')], after: 30 }));
  k.push(B.row({ runs: [B.t('Interests: ', { bold: true }), B.t('Internship/OJT and entry-level roles in software engineering, full-stack development, data and IT')], after: 30 }));
  k.push(B.row({ runs: [B.t('Availability: ', { bold: true }), B.t('Internship/OJT from December 2026; open to remote, hybrid or onsite work')], after: 0 }));

  return B.doc({ title: 'Curriculum Vitae - Paul John E. Antigo', creator: 'Paul John E. Antigo', children: k, footerText: 'Paul John E. Antigo  |  Curriculum Vitae' });
}

(async () => {
  const B = make({});
  await B.save(resume(null), path.join(OUT, 'Paul-John-Antigo-ATS-Resume.docx'));
  await B.save(resume(PHOTO), path.join(OUT, 'Paul-John-Antigo-PH-Resume.docx'));
  await B.save(cv(PHOTO), path.join(OUT, 'Paul-John-Antigo-CV.docx'));
})();
