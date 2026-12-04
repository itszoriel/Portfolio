# Application workspace: setup and operation

This extends the existing React 19 / TypeScript / Vite 7 portfolio. The original
public resume generators, credentials, portrait and downloads are retained.
Node.js Vercel functions implement the private API and production page gate.
PDFKit and fflate generate PDFs/ZIPs on demand from saved structured snapshots;
there is no filesystem persistence or browser-side Gemini client.

## Owner account: no default credentials

Only the email explicitly configured as `OWNER_EMAIL` can sign in. This is a
single-owner password login, not an email verification or signup service.
There is no public registration, password reset email, or invented password.

1. In this repository on Windows PowerShell, run:

   ```powershell
   node scripts/owner-password.mjs
   ```

   Enter your own password (at least 16 characters). Input is hidden. The command
   prints a salted scrypt `OWNER_PASSWORD_HASH` and random `SESSION_SECRET`.
   It does not save or print the password. Keep the password in your password
   manager. Do not send the password, hash, session secret, Redis token, or Gemini
   key in chat.
2. Configure the email you want to authorize as `OWNER_EMAIL`. The public contact
   email is not automatically authorized; only this exact configured account is.
3. Add the required environment variables to the existing Vercel project using
   its environment settings or the CLI from this linked repository:

   ```powershell
   npx --yes vercel env add OWNER_EMAIL preview
   npx --yes vercel env add OWNER_PASSWORD_HASH preview
   npx --yes vercel env add SESSION_SECRET preview
   npx --yes vercel env add APP_ORIGIN preview
   npx --yes vercel env add UPSTASH_REDIS_REST_URL preview
   npx --yes vercel env add UPSTASH_REDIS_REST_TOKEN preview
   npx --yes vercel env add WORKSPACE_NAMESPACE preview
   ```

   Each command prompts for the value. `APP_ORIGIN` must be the exact HTTPS origin
   of the preview you use, without a trailing slash, path or wildcard. Use an
   assigned stable preview domain, or update it for each generated preview URL
   and redeploy. A wrong origin causes a 403 on login/saves. Repeat for
   `production` using `APP_ORIGIN=https://paul-antigo.vercel.app` and a different
   namespace, e.g. `portfolio-workspace-production-v1`. Use separate session
   secrets for Preview and Production. If they share a Gemini project, use the
   **same Redis database**, `AI_BUDGET_NAMESPACE` (e.g.
   `portfolio-gemini-project-budget-v1`) and AI limit settings in both environments
   so their AI calls share one allowance, while record namespaces remain separate.
   Separate Redis databases require separate Gemini projects to preserve that
   provider-project budget boundary.
4. Redeploy after changing environment variables. Open `/admin/login` and enter
   your configured email and the password you chose. Missing owner configuration
   keeps sign-in disabled. Missing/unavailable Redis blocks login and persistence.
5. Confirm `/admin/documents`, `/admin/applications`, `/admin/profile` and
   `/admin/usage` work in the signed-in browser. In a private browser window,
   `/admin/documents` must redirect to `/admin/login`, and
   `/api/workspace?action=profile` must return 401 once owner configuration is
   present (503 when not configured). Downloads require the same owner session.

Sessions use HMAC signatures, HttpOnly / SameSite=Strict cookies and Secure on
HTTPS, with an eight-hour expiry. Writes require the exact configured Origin and
JSON. Login attempts have persistent per-IP and global 15-minute ceilings.
Sign out clears the browser cookie. To revoke all existing sessions or recover
from a lost password, replace `OWNER_PASSWORD_HASH` and `SESSION_SECRET` through
your Vercel account and redeploy. Rotating the session secret invalidates sessions;
stateless sessions do not provide individual remote session revocation.

## Persistent storage

There was no existing database in this repository. Configure one Upstash Redis
database with its REST URL and **write-capable** REST token. The server adapter
uses HTTPS commands and Lua scripts. A read-only token cannot save or reserve
usage. Select a free plan if available to your account; no paid resource, billing
upgrade or auto-upgrade is required by this implementation or provisioned by it.
Check your actual provider plan, persistence, eviction policy and quotas before
storing personal records. Enable persistent storage and disable eviction of
application records; do not point this at an expiring scratch database.

Limits: 200 saved applications, up to 50 retained snapshots per application, and
50 profile revisions. Application records and retained history have no automatic
expiry. AI-result cache entries expire after 90 days; saved applications retain
their content independently. Daily counters expire after 48 hours and locks after
120 seconds. Usage history beyond that retention is not an analytics archive.
Errors fail closed: there is no process-memory fallback in deployed code.

The Applications view exports a private JSON backup. Keep backups in a private
location. Full profile snapshots intentionally duplicate facts for history;
storage use grows with applications and revisions. External Redis backups and
account recovery remain your responsibility. There is no bulk-delete UI or
automatic destructive cleanup in this release. A namespace change creates an
empty workspace; retain the old namespace for recovery.

For a live integration check after configuring a **disposable** test database:

```powershell
node --env-file=.env.local scripts/check-live-storage.mjs
```

This exercises the real production Lua against 20 parallel reservations in a
unique temporary namespace. Exactly five must succeed for a 30,000-token total.
It does not use Gemini or change application records; test keys expire.

## Gemini setup and controls

`GEMINI_API_KEY` is read exclusively from the server environment. Never prefix it
with `VITE_`, embed it in source, enter it in a public demo, or send it in a prompt.
The Vercel environment listing on November 12, 2026 showed this name in
**Production only**; its value was not read for implementation.

Default: `GEMINI_MODEL=gemini-3.5-flash-lite`, `thinkingLevel=minimal`, structured
JSON response schema, and no tools. Current official docs list free input/output
for this model, but your project's actual access and allowance are not established
by that listing. No alternate model is selected automatically.

1. Check the model and actual project limits in Google AI Studio. Keep billing
   disabled; this application cannot prevent charges if you later attach billing
   to the Google project. Google's free tier may use submitted content to improve
   its products. Review job descriptions/company text before sending them.
2. Add the key to Preview separately if you want real preview tests:

   ```powershell
   npx --yes vercel env add GEMINI_API_KEY preview
   npx --yes vercel env add GEMINI_MODEL preview
   npx --yes vercel env add GEMINI_FREE_TIER_CONFIRMED preview
   ```

   Set the model above and `GEMINI_FREE_TIER_CONFIRMED=true` **only after** verifying
   free-tier access for that project. Repeat the model/confirmation for Production.
   Your existing Production key need not be replaced. Redeploy afterward.
3. Starting application controls are 5 generation attempts per UTC day,
   4,000 input tokens/request, 2,000 maximum generation tokens/request and 30,000
   reserved tokens/day. `.env.example` lists their configurable names. Values can
   be lowered to the account's actual allowance; the server rejects values above
   these ceilings. Google has separate project quotas and a Pacific-time daily
   reset. The panel displays the application's UTC reset in local time.
4. Click **Tailor with Gemini** once using a short fictional job description.
   A real success must produce a validated preview and provider usage in AI Usage.
   Repeat unchanged inputs: the result should say saved content was reused, with
   no new generation count. Change the job description: the cache must invalidate.
5. Review every sentence and evidence link before marking Ready or exporting an
   application for use. Schema/identifier validation does not prove every model
   sentence is true. Actual employment titles, dates and responsibilities are
   rendered from immutable approved profile claims, not generated replacements.

The server calls `countTokens` first; this is not a generation attempt. Its exact
count includes system/context/schema. Oversized input is rejected before
generation; shorten reference text or reduce approved context. The prompt sends
up to 16 relevant approved skills plus compact approved education, employment,
projects and credentials. It excludes identity/contact fields, portrait, review
notes and raw PDFs. Common phone/email patterns and configured secrets are
redacted from free text as well. No prompts or credentials are logged by app code.

Every actual generation attempt reserves one request and exact input + maximum
output tokens using one atomic Lua operation. All features share the same keys.
Concurrent duplicate input is locked, and completed output is cached using input,
profile content/version, prompt version and model configuration. Reservations
remain charged on malformed output, provider errors, timeouts and absent usage;
they are not reclaimed, preventing races and unknown usage from creating credit.
Provider-reported totals/thinking are recorded separately; unavailable usage is
explicitly labelled. No SDK retries or retry loops exist. A provider 429 blocks
further generation for the current application day. Saved documents, cached
results and manual editing remain available.

## Profile, drafts and evidence

The initial private profile is `server/data/master-profile.json`, imported from
`src/data/profile.json`, existing generators and `resume/content-review.md`.
The original portrait is `/images/paul-john-antigo.jpg`. It and the existing
standard documents were already public; this implementation does not claim they
became private.

My Profile has contact fields, a summary, claim editing, approval checkboxes and
evidence selection. Advanced JSON supports adding stable claim/evidence IDs.
Approved claims require existing evidence IDs; duplicate and unknown IDs are
rejected. Research with an unavailable original manuscript, awards lacking
attached records, time-sensitive academic year, and unverified availability /
internship requirements are flagged and excluded. Course completion is not
presented as Microsoft/AWS professional certification. Review evidence before
approving. Public changes are a separate source review and deployment.

Saving the master creates a new version. Applications retain their original
profile snapshot; changing that snapshot on an existing application is rejected.
Start a new application to tailor against a later master. Draft edits affect only
that application. Writes use optimistic revision checks so two tabs cannot
silently overwrite one another. The history view downloads earlier document ZIPs
within the retained 50 versions. No download marks an application Applied.

The requirement map distinguishes Supported, Partially supported and Gap or
needs confirmation. Correct wording, assessment and supporting claims manually.
Supported rows require evidence tied to the listed approved claims. No ATS score
or hiring probability is computed. Repeated requirements and linked skills are
counted from saved records, once per application, without AI.

## Documents and interview preparation

Create one application context and shared content. Edit summary, skill/project
selection, optional cover letter and email. Compare with the standard profile.
Template selection (Classic or Compact) changes layout without generation.
Save edits before using PDF preview or downloads; this ensures exports correspond
to a saved version. Selected optional documents need nonempty content.

The ZIP always includes CV, photo resume and ATS resume; it adds a cover-letter
PDF and email text only when selected. The photo resume uses the original JPEG.
All PDF text and clickable links are black. ATS layout is single-column flowing
text without photos, icons, text boxes or tables. Regular type is 10.5 pt (10 pt
Compact), and long content wraps onto additional pages instead of being shrunk.
The standard test fixture is one-page resumes and a two-page CV. Longer edits may
change pagination; review the exact PDF preview before use.

Interview preparation runs only on click, returns five grounded questions and
brief talking points, and saves a version for reuse. Answer feedback sends the
selected question, answer and only the referenced approved claims; it shares the
same budget. The answer text is not logged or saved as an application field.
Feedback is saved; older feedback remains in retained application versions.

## Local checks and deployment

```powershell
npm ci
npm run build
npm run lint
npm test
npm run verify:workspace-pdfs
python resume/verify_documents.py
```

PDF visual/extraction verification requires installed `pymupdf`. Output fixtures
are private/ignored under `output/workspace-tests/`. `tests/workspace.test.mjs`
uses **simulated Gemini and Redis**, not real model output or a live persistent
service. `scripts/check-live-storage.mjs` is the separate real Redis integration
test. Do not conflate them with deployed/real API verification.

For the interface plus server locally, set local-only variables in ignored
`.env.local`, with `APP_ORIGIN=http://127.0.0.1:5173`, then run:

```powershell
npm run dev:workspace
```

This requires Node 24 (observed locally). The existing `npm run dev` is frontend
only. Production page gating is performed by the Vercel rewrite/function; local
Vite still checks owner access before loading private data.

Deploy a Preview through the existing linked Vercel project:

```powershell
npx --yes vercel deploy --yes
```

Check public `/`, `/work/munlink`, `/roles/application-development`,
`/roles/it-support`, `/roles/data-and-analytics` and
`/work/application-workspace`. The latter is a fictional demo with no AI endpoint
calls. Test owner configuration, anonymous page/API/download denial, login,
save/edit/export, optional ZIP files, history, parallel real Redis reservations,
and one real model generation/cache hit before enabling the private workspace
for application use. Keep Preview records separate from Production.

After preview checks, deploy using the same workflow:

```powershell
npx --yes vercel deploy --prod --yes
```

Smoke-test the production URLs and standard downloads again. To recover a bad
release, use the previous known-good deployment through the Vercel account;
redeploy it using the existing project workflow. Database records are separate
from builds. Do not change namespaces or delete keys as part of a code rollback.

If setup is incomplete, return only the nonsecret error/status and the URL that
failed. Do not return credentials. An Origin 403, storage 503, model 502, quota
429, malformed-output 422, or stale-record 409 should be diagnosed separately.

## Official references checked November 12, 2026

- [Model and capabilities](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite)
- [Free-tier model pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)
- [Thinking settings](https://aistudio.google.com/docs/thinking)
- [Structured output](https://aistudio.google.com/docs/structured-output)
- [Project quotas and Pacific reset](https://aistudio.google.com/docs/rate-limits)
- [Upstash REST API](https://upstash.com/docs/redis/features/restapi)
- [Vercel Node functions](https://vercel.com/docs/functions/runtimes/node-js)
- [Vercel environment CLI](https://vercel.com/docs/cli/env)
