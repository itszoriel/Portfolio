# Paul John E. Antigo - Portfolio

This is my personal developer portfolio. It includes my projects, experience, skills, credentials, and a case study for MunLink.

Built with React, TypeScript, Vite, and Tailwind CSS.

## Private application workspace

Owner login: `/admin/login`; workspace: `/admin/documents`. Includes a versioned,
evidence-backed master profile, editable application packs, private PDF/ZIP exports,
application history, requirements mapping, optional interview preparation and shared
server-side Gemini limits. Missing configuration blocks owner login and AI.

Read [setup, owner authorization, limits and verification](docs/application-workspace.md).
The [environment example](.env.example) contains placeholders only. Public role
views live under `/roles/`; `/work/application-workspace` is a fictional public demo
with no access to private records or model endpoints.

## Run locally

```bash
npm install
npm run dev
```

Use `npm run build` to create a production build.

## Application documents

Shared contact details, education, credentials, study plans, and project facts live
in `src/data/profile.json`. Both the website and document generators read it.
The three downloadable documents (ATS resume, PH resume with photo, and 3-page CV)
are built by `resume/v2/`: `portfolio_docs.cjs` holds the content and `blocks.cjs` the
two-column layout (section labels on the left, content on the right, Arial, black text,
ruled sections, right-aligned dates). The ATS resume has no photo and no tables; the PH
resume adds the 2x2 portrait in the header.

```bash
npm install --no-save docx     # once, if not already available
bash resume/v2/build.sh        # needs LibreOffice (soffice) and Python with pypdf
```

`build.sh` writes the PDFs to `public/resumes/`, refreshes the legacy alias
`public/Paul-John-Antigo-Resume.pdf`, saves the editable Word files as
`resume/Paul-John-Antigo-*-Editable.docx` (git-ignored), and runs
`resume/verify_documents.py`. LibreOffice drops `tel:` links on export, so
`fix_tel.py` restores the phone link in the PDFs. Set `SOFFICE` if LibreOffice is
not on your PATH.

The earlier ReportLab/Word-template pipeline (`build_resumes.py`, `generate_cv.py`,
`build_ats_docx.py`) is kept for reference but no longer produces the served files.

The generators reject colored PDF text or missing contact/certificate links.
The verifier also checks page counts, consistent facts, DOCX text colors, and the
legacy download alias. Render the PDFs and review every page after content changes;
automated checks do not establish visual quality or universal ATS compatibility.
See `resume/content-review.md` for evidence and items that still need owner review.

Run `npm run build` after regenerating documents, followed by `npm run preview` to
check the production output. Every document menu reads the canonical paths in
`src/content.ts`; `/Paul-John-Antigo-Resume.pdf` remains a supported legacy alias.
The original hero is preserved. Credentials is the first content section after the
hero, followed by Experience, Skills, Projects, About, and Contact. Website colors continue to adapt
to light and dark themes.
