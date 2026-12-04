# Verification record — November 12, 2026

## Executed locally

- `npm run build`: TypeScript project check and Vite production build passed.
- `npm run lint`: passed.
- `npm test`: 11 test groups passed. Real server handlers, schema/reference
  validators and document renderer; **simulated** Redis and Gemini transports.
  Includes unsigned endpoint/page denial, wrong owner, altered/expired session,
  login throttling, Origin rejection, snapshot conflict/immutability, AI cache
  reuse/invalidation, 15 parallel distinct generations capped at five, duplicate
  lock, shared feature limits, lower token ceiling, malformed/truncated/provider
  errors, missing usage and missing configuration. Production and Preview storage
  adapters map daily usage to one budget namespace while separating records.
- `python scripts/verify-workspace-pdfs.py`: generated PDFs have black selectable
  text, expected unmodified employment title/dates, clickable links, expected
  photo presence/absence and text within checked bounds. Standard fixture: ATS
  1 page, photo resume 1 page, detailed CV 2 pages. Long fixtures use 2 pages.
  ZIP integrity and its five selected files passed. Required-only ZIP has 3 PDFs.
- Visual inspection: standard ATS, photo resume and CV continuation rendered;
  footer-induced extra blank pages were found and fixed before final verification.
- `python resume/verify_documents.py`: existing public ATS/photo/CV and legacy
  alias passed; editable existing Word files passed structural checks. Their
  existing Word-rendering limitation remains documented in the README.
- Browser: actual disabled-login UI; simulated owner fixture saved role/company
  and a manually edited summary, enabled private download links and returned a
  `%PDF-` response from the real PDF endpoint. Saved status remained Draft.
  A 390-pixel mobile viewport had no horizontal document overflow. Public
  fictional demo rendered independently of owner records. Test UI uses in-memory
  storage and a random test-only session, never real owner credentials or Gemini.
- Dependency audit after compatible patches: runtime `npm audit --omit=dev`
  reported 0 advisories. Full audit retains 7 moderate development-tool advisories
  in the TypeScript ESLint/minimatch chain. No forced framework downgrade or
  major-version migration was applied.

## Deployment checks

Vercel preview deployment succeeded. Real preview checks showed:

- session endpoint: `configured: false`, `authenticated: false`;
- private Documents GET: HTTP 302 to `/admin/login`;
- profile GET: HTTP 503 with configuration-required message and no private data;
- private responses: no-store and noindex/nofollow headers.

Preview also has the existing Vercel account-level deployment protection. Tests
through Vercel CLI bypassed that outer protection for inspection and are not
evidence that Preview is publicly accessible. The CLI automatically created an
automation bypass secret; revoke only the test-created secret after inspection,
without disabling existing deployment protection.

## Not established by the tests above

There is no configured owner account or production/preview Redis service yet.
Gemini's key exists in Vercel Production only; its value was not read. No real
Gemini generation was performed. Model access, actual free-tier quotas and output
with the chosen minimal-thinking settings require one real authenticated test
after setup. Server logic is tested with simulated structured output, not real
model behavior.

Live Redis Lua concurrency/persistence, configured-owner deployed login, and
deployed save/export/history remain configuration-dependent checks. A disposable
storage provisioning experiment did not return usable credential fields, so it
does **not** count as a successful live Redis test. The reproducible
`scripts/check-live-storage.mjs` test is provided for configured storage.

Follow [the setup and verification guide](application-workspace.md). Never treat
local fixtures as real application records or as proof of a configured live
private workspace. Review all model wording and PDF layout before submitting.
