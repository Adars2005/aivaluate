# aivaluate — Production Hardening & Feature Plan

**Status:** Implementation complete and deployed to Vercel. Hosted migrations/RLS/storage and auth URLs are applied, `npm run doctor` is fully green, and live email/password auth is verified. Live upload/rasterization/Storage/cache/delete are verified end-to-end; a live AI-graded result is now possible by switching the AI provider to Groq (via `AI_PROVIDER=groq` and `GROQ_API_KEY` in `.env.local`), which bypasses the OpenRouter free-tier daily 50-request cap. OpenRouter remains the default; both providers are supported via the `AI_PROVIDER` env var.
**Date:** 2026-12-04 (implementation tracker updated same day)
**Business plan:** [`business-plan.md`](business-plan.md) — pricing, GTM, ₹1L/month path, 12-month roadmap.
**Repo:** <https://github.com/Adars2005/aivaluate> · **Live:** <https://aivaluate-lac.vercel.app>

---

## Implementation status (live tracker)

Legend: ✅ done · ⚠️ done with caveat/deviation · ⬜ not done.

| Area | Status | Notes |
| --- | --- | --- |
| Phase 0 — config, deps, env template, local PDF worker | ✅ | `npm install` done; `@google/generative-ai`, `zustand`, `uuid` removed; Supabase SSR, `pdf-lib`, Vitest added; worker copied to `public/pdf/` |
| Phase 1 — DB migration, Auth, RLS, middleware | ✅ | Schema/policies applied to hosted Supabase with `npm run db:apply`; `npm run auth:configure` set the Vercel Site URL + localhost/Vercel redirects. Email + password signup/login, forgot/reset password, in-app password change, `/auth/callback`, middleware, `/api/me`, Settings page built. Live login confirmed. |
| Phase 2 — Scanner, PDF assembly, signed uploads, raised caps | ✅ | Camera/ImageCapture scanner, page tray, pdf-lib assembly, direct-to-Storage signed uploads, 100MB/no-12-page-cap, full-res originals + LLM copies. Fixed a live E2E regression where optimized `llm/` copies were referenced but never uploaded; `llm/` copies are now persisted for both individual-page and composite-sheet evaluations. |
| Phase 3 — Single OpenRouter call + cache | ✅ | Merged prompt/schema, `evaluateOnce()`, idempotent cache check, `llm_usage`, pre-call catalog model selection, explicit Re-evaluate button (new record), daily quota check in shared `runEvaluation()` helper |
| Phase 4 — Durable history + review + mutations | ✅ | `/library` from DB with search/subject filter, `/mapping/[id]` from cached JSONB + signed URLs, mark override PATCH, authenticated DELETE with Storage cleanup |
| Phase 5 — Dashboard, filters, export, settings | ⚠️ | Dashboard, history filters, Settings, CSV + text-PDF export, real Classroom/Assignments and `/home` alias done. **Not done:** batch evaluate, share links, OCR search |
| Phase 6 — Tests, lint/build, docs | ✅ | 28 unit/integration tests pass (incl. Groq provider tests); `typecheck`, `lint`, `build` all pass; `README.md` and pgTAP RLS script written. Vercel production deployment is live and connected to GitHub. Manual live smoke verified auth, upload, LLM-copy storage, cached-result rendering, zero-cost re-views and delete cleanup. Groq vision provider support added (max 3 images/request, `qwen/qwen3.8-27b`). **Remaining:** Playwright E2E, live RLS run. Live AI-graded result now possible via Groq or after OpenRouter quota reset/credits. |
| D1 ephemeral state | ✅ | `inMemoryStore.ts`, `history.ts`, `store/session.ts`, `/api/process` deleted; no localStorage or temp files remain |
| D2 two calls / no cache | ✅ | One `evaluateOnce()` call site; cache hit returns before LLM; read handler has no OpenRouter import (unit-tested) |
| D3 caps | ⚠️ | 100MB / 60-page LLM ceiling / 4000px originals / 1600px LLM copies / composite tiling implemented. **60-page ceiling remains a configurable safety limit, not truly unlimited.** |
| D4 identity / hardcoded chrome | ✅ | Email + password auth, middleware, per-user RLS, dynamic profile in `AppShell`, Settings page (profile + password); `rg "Madhur\|Delhi Public School"` is clean |
| D5 CDN worker | ✅ | Local worker copied by `postinstall`/`prebuild`, `workerSrc = "/pdf/pdf.worker.min.mjs"`; ESLint ignores generated worker |
| D6 auth on mutations | ✅ | 401/404 ownership checks, Zod-validated PATCH/DELETE, service role only after ownership check, Storage cleanup on delete |
| D7 email + password auth | ✅ | Signup (name, optional school), sign-in, forgot password, reset password, in-app password change, friendlier auth errors, shared validation tests. Magic-link/OTP removed from the UI. **Email delivery/confirmation still requires a real Supabase project.** |
| D8 preflight doctor | ✅ | `scripts/doctor.mjs` + `npm run doctor`: validates env, Supabase auth settings/tables/bucket, OpenRouter key and model catalog. No secret values printed; no LLM call. |
| D9 rebrand + production deploy | ✅ | All product naming is **aivaluate**; new logo, icons, metadata, split-screen auth, dark sidebar shell, premium dashboard/upload/library/classroom/assignments styling. GitHub repo pushed, Vercel project `aivaluate` created, env vars synced, deployment protection disabled, Git auto-deploy connected. Live: <https://aivaluate-lac.vercel.app>. |

**Verification run (2026-12-04):** `npm run typecheck` ✅ · `npm run lint` ✅ · `npm test` ✅ (26 tests) · `npm run build` ✅ (22 routes). `npm run doctor` passes every env/auth/table/storage/OpenRouter check. Vercel production build is live at <https://aivaluate-lac.vercel.app>; live email/password login and the authenticated app shell were confirmed. A test account on localhost against the hosted DB completed rasterization, signed uploads, draft/page persistence, and the LLM request; Storage contained `pages/`, `llm/` and `original.pdf`. The LLM returned HTTP 429 because the OpenRouter account's free-model daily limit was exhausted before the call, so no AI-graded result could be recorded. A seeded cached result rendered correctly in `/mapping/[id]` and `/library`, repeated re-views created 0 `llm_usage` rows, and DELETE removed the DB rows plus all Storage objects. The OpenRouter 429 now maps to a friendly, non-retrying message.

**Hosted setup (resolved 2026-12-04):** `SUPABASE_ACCESS_TOKEN` was added to `.env.local`; `npm run db:apply` applied `0001_init.sql` and `0002_signup_school.sql`, and `npm run auth:configure` set the hosted Site URL to the Vercel URL with localhost + Vercel redirects. `npm run doctor` confirms all four tables and the private `marksheets` bucket exist. The token is optional at runtime and must never be committed.

**Remaining live-evaluation blocker:** OpenRouter free models have an account-wide 50-request/day cap. The test account hit it before the first successful evaluation. Add credits to the OpenRouter account (the provider notes 10 credits unlock 1,000 free-model requests/day) or wait for the daily reset, then retry. The app's own per-user quota (`OPENROUTER_DAILY_LIMIT`, default 50) is separate and continues to be enforced before any token is spent.

### What was actually implemented (file map)
- **Schema/policies:** `supabase/migrations/0001_init.sql`
- **Auth:** `src/middleware.ts`, `src/app/login/page.tsx`, `src/app/forgot-password/page.tsx`, `src/app/reset-password/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/api/me/route.ts`, `src/app/settings/page.tsx`, `src/lib/auth/{validation,errors}.ts`, `supabase/migrations/0002_signup_school.sql`
- **Supabase clients:** `src/lib/supabase/{server,client}.ts`
- **Scanning/PDF:** `src/components/scanner/MarksheetScanner.tsx`, `src/lib/pdf/{rasterize,compose,image}.ts`, `scripts/copy-pdf-worker.mjs`
- **AI:** `src/lib/openrouter/{client,prompts,schemas}.ts`, `src/lib/mapping/normalize.ts`, `src/lib/evaluations/runEvaluation.ts` (single LLM call site + quota)
- **API:** `src/app/api/uploads/sign/route.ts`, `src/app/api/evaluations/{route.ts,draft/route.ts,[id]/route.ts,[id]/pages/route.ts,[id]/re-evaluate/route.ts}`, `usage`, `health`
- **UI:** `src/app/page.tsx`, `src/app/library/page.tsx`, `src/app/mapping/[id]/page.tsx`, `src/app/dashboard/page.tsx`, `src/app/classroom/page.tsx`, `src/app/assignments/page.tsx`, `/home` alias, updated `AppShell` and `QuestionCard`
- **Export:** `src/lib/export/report.ts` (CSV + text PDF from cached JSONB)
- **Tests/docs:** `tests/*.test.ts` (cache/quota/export/auth invariants), `supabase/tests/rls.sql`, `README.md` (ordered run commands + Windows notes), `business-plan.md` (pricing, GTM, revenue roadmap), `.env.example`, `vitest.config.ts`

### Not implemented yet (carry-over backlog)
1. Playwright E2E: signup → scan → PDF → upload → evaluate → 100 views with 0 OpenRouter calls.
2. ~~Live RLS test with two Supabase users.~~ ⚠️ pgTAP script written at `supabase/tests/rls.sql`; still needs to be run against a real project.
3. ~~Report export (PDF/CSV).~~ ✅ done in `src/lib/export/report.ts`. Still open: batch evaluation, shareable read-only links, OCR full-text search.
4. ~~Explicit "Re-evaluate" action creating a new evaluation with a new call.~~ ✅ done via `POST /api/evaluations/[id]/re-evaluate`.
5. ~~Real content for `/home`, `/classroom`, `/assignments`.~~ ✅ done (dashboard alias, subject groups, attention queue).
6. Mutation rate limiting / audit log beyond the daily quota check and `/api/usage` widget.
7. ~~Deployed smoke test after migrations~~ ⚠️ auth/upload/cache/delete verified; actual AI-graded output still needs an OpenRouter call after the free-tier quota resets or credits are added.

### Trade-offs & deviations
- **Draft endpoint added:** uploads go directly to Storage, so creation is split into `POST /api/evaluations/draft` (pending row) and `POST /api/evaluations` (single LLM call). Also added `POST /api/evaluations/[id]/pages` to persist page rows.
- **No automatic retry on LLM failure:** failed call → `status='failed'`; a click is required to retry. This preserves "one call per evaluation attempt" but reduces resilience to transient 429/5xx.
- **Pre-call model fallback:** the configured model is checked against the live catalog *before* the single request; a retired model is swapped without making an extra LLM call. If the call itself fails, no fallback call is made.
- **Composite sheets for long marksheets:** necessary to keep one request, but region coordinates depend on a deterministic `sheet_map` transform. Accuracy on very dense 60-page documents is lower than individual pages.
- **Service-role usage:** needed for reading page bytes and minting signed URLs; every route re-checks `auth.uid()` first. This is a trust boundary that must be reviewed before production.
- **Consent is per evaluation:** the checkbox remembers prior acceptance via `profiles.consent_at` but still requires a per-upload confirmation.
- **Cost is assumed $0:** `llm_usage.cost_usd` is written as 0 for `:free` models; if the user switches to a paid model, cost tracking is not implemented.
- **Re-evaluate duplicates storage:** the new record copies all page/original files to `users/<uid>/<newId>/` before making its one call. This preserves the old result and history but doubles Storage usage until the old evaluation is deleted.
- **Daily quota is per user, not per IP:** enforced from `llm_usage` rows against `OPENROUTER_DAILY_LIMIT` (default 50) before any token is spent. It is bypassable only by creating another account; there is no mutation rate limiting yet.
- **Provider quota is separate from app quota:** OpenRouter's free-model cap (currently 50 requests/day account-wide) can return 429 even when the per-user app quota shows headroom. The app never retries automatically; it stores the failed row with a friendly "add credits or wait for reset" message so the teacher can retry explicitly.
- **Composite-sheet books:** individual 1600px LLM copies are kept even when composites are used, so explicit re-evaluate and delete work without regenerating images. This trades a little Storage for deterministic retries.
- **Auth changed from magic link to email + password (2026-12-04):** requested by the user. Signup supports `display_name` and an optional `school`; password reset round-trips through `/auth/callback?next=/reset-password`. This adds password-management UX and requires Supabase's Email provider + confirm-email setting to be configured. It removes passwordless login and its lower friction; a future "magic link" toggle would need to coexist with the same callback.
- **PDF report is text-only:** generated in-browser with `pdf-lib` standard fonts from cached JSONB; it does not embed the original page images. Full image-rich reports would need a server renderer or a larger client bundle.

---

## 0. Decisions confirmed with the user

| Topic | Decision |
| --- | --- |
| Database + files | **Supabase** (Postgres + Storage + Auth), free tier to start |
| Identity | **Email + password auth** (signup, sign-in, forgot/reset password, in-app change), per-user history |
| "Stateless" | **No server memory, no OS temp files, no localStorage** — all state in Postgres/Storage; API routes are pure and horizontally scalable |
| Scanning | **Browser camera → high-res photos → multi-page PDF**, then upload that PDF (or a local one) for evaluation |
| AI provider | **OpenRouter free models**, configurable, **exactly one LLM call per evaluation** |

Non-negotiable product guarantee: **an evaluation result is generated once and cached in Postgres. Opening the history page or an evaluation 1,000 times triggers 0 LLM requests and 0 tokens.** Only an explicit user action (`Re-evaluate`) may create a new evaluation with a new call.

---

## 1. Current state (what exists today)

`Next.js 15 App Router · React 19 · TypeScript strict · Tailwind v4 · Zustand · pdfjs-dist · Google Gemini SDK`

- `/` — upload **two** files (question paper + answer sheet), rasterize client-side to 12 × max 1100px JPEGs, POST base64 to `/api/process`.
- `/api/process` — **two Gemini calls** (extract questions, then map answers), writes page JPEGs to `os.tmpdir()`, stores sessions in an in-process `Map` (200 sessions / 1h TTL).
- `/mapping/[id]` — question cards + image viewer with normalized green region overlays; zoom/page nav already implemented.
- `/library` — **localStorage** history, capped at 6 sessions, with base64 pages stuffed into the browser.
- Nav items `/home`, `/classroom`, `/assignments` are static placeholders.
- Client deliberately **discards server URLs** and re-injects base64 data URLs because temp files die on restart — the architecture is not durable.
- No auth, no DB, no tests, no deploy config, no `.env.example`.
- `GEMINI_MODEL` defaults to `"gemini-3.6-flash"`, which is Gemini SDK-only and does not exist on OpenRouter.

### Problems to eliminate
1. Ephemeral state (Map + temp files + localStorage) → lost on redeploy, breaks across devices, cannot scale to multiple instances.
2. **2 LLM calls** per evaluation, and no cache → re-viewing re-calls nothing today only because data lives in the browser; history is fragile and non-portable.
3. Hard caps: 10 MB / 12 pages / 1100px — blocks real multi-page scanned marksheets.
4. No per-user isolation; hardcoded `"Madhur Rastogi"` / `"Delhi Public School, Bokaro Steel City"` in `src/components/layout/AppShell.tsx`.
5. PDF worker loaded from `unpkg.com` CDN (offline/supply-chain risk).
6. No validation of who can read/update/delete a session; `PUT`/`DELETE` exist but are unused and unauthenticated.

---

## 2. Target architecture

```
Browser (stateless UI)
 ├─ Supabase Auth (email + password, cookie session via @supabase/ssr)
 ├─ Scanner: getUserMedia + ImageCapture → high-res JPEG pages
 │    → pdf-lib assembles multi-page PDF → download + keep in memory
 ├─ Direct-to-Storage upload via short-lived signed URLs
 │    (original PDF + optimized page JPEGs under users/<uid>/<evalId>/)
 └─ Next.js Route Handlers (stateless)
      ├─ POST /api/evaluations  → cached? return JSONB : ONE OpenRouter call → persist JSONB
      ├─ GET  /api/evaluations/[id] → JSONB + short-lived signed image URLs (0 LLM)
      ├─ GET  /api/evaluations → paginated/filterable history (0 LLM)
      ├─ PATCH /api/evaluations/[id] → manual mark edits / metadata (0 LLM)
      └─ DELETE /api/evaluations/[id] → Storage objects + row (0 LLM)

Supabase
 ├─ Auth: email + password (optional school in metadata)
 ├─ Postgres: profiles, evaluations (result JSONB), evaluation_pages, llm_usage — RLS on auth.uid()
 └─ Storage bucket `marksheets` (private), path prefix = user id, signed read URLs (TTL ~1h)

OpenRouter
 └─ ONE chat-completions request with all page images + combined extraction/grading JSON schema
```

**Statelessness rule:** a route handler may only read the request, the caller's Supabase session, and Supabase data. No `global` mutations, no `Map`, no `fs.writeFile`, no localStorage-backed history. React component state for the in-progress scanner wizard is fine; persisted state is not.

---

## 3. Database schema (Supabase / Postgres)

```sql
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  school text,
  created_at timestamptz not null default now()
);

create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  student_name text,
  subject text,
  tags text[] not null default '{}',
  source_type text not null check (source_type in ('scan','upload','both')),
  status text not null check (status in ('pending','processing','ready','failed'))
           default 'pending',
  document_path text,                 -- original PDF in Storage
  question_document_path text,        -- optional reference paper
  page_count integer not null default 0,
  result jsonb,                       -- FULL cached evaluation; never recomputed on read
  llm_model text,
  llm_attempts integer not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);
create index evaluations_user_created_idx on public.evaluations (user_id, created_at desc);

create table public.evaluation_pages (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  page_index integer not null,
  kind text not null check (kind in ('marksheet','question')),
  storage_path text not null,
  width integer,
  height integer,
  unique (evaluation_id, kind, page_index)
);

create table public.llm_usage (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  model text not null,
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  cost_usd numeric not null default 0,   -- 0 for :free models
  created_at timestamptz not null default now()
);
```

**RLS:** enabled on all four tables; policy `using (user_id = auth.uid())` for select/insert/update/delete (`profiles.id = auth.uid()`). Server routes use the **anon key + user session** for ordinary reads/writes; a service-role client is used only in the evaluator route to fetch page bytes for OpenRouter and to sign URLs, after re-checking `auth.uid()` against the row.

**Storage:** private bucket `marksheets`. Storage policy restricts every object to `(storage.foldername(name))[1] = auth.uid()::text`. Paths: `users/<uid>/<evaluationId>/original.pdf`, `.../pages/marksheet-000.jpg`, `.../pages/question-000.jpg`.

---

## 4. One LLM call, cached forever

### 4.1 Merge the two prompts into one
Replace `QUESTION_EXTRACT_PROMPT` + `ANSWER_MAP_PROMPT` with a single `EVALUATE_MARKSHEET_PROMPT` and a single response schema:

```ts
{
  questions: [{
    displayNumber, parentNumber, subpart, text, maxMarks,
    awardedMarks, status, feedback, transcribedAnswer,
    regions: [{ pageIndex, x, y, width, height }]
  }],
  unmatchedAnswers: [{ transcribedText, regions: [...] }],
  overallSummary: string
}
```

This preserves the existing `mergeExtraction()` output shape (`ProcessResult`) so `QuestionCard`, `AnswerViewer` and the `/mapping/[id]` UI keep working with minimal changes.

### 4.2 Provider
- Drop `@google/generative-ai`; call `https://openrouter.ai/api/v1/chat/completions` with `fetch`.
- Headers: `Authorization: Bearer $OPENROUTER_API_KEY`, `HTTP-Referer`, `X-Title: aivaluate`.
- `response_format: { type: "json_schema", json_schema: { strict: true, schema: … } }`; validate with Zod before persisting.
- `OPENROUTER_MODEL` default: **`nvidia/nemotron-3.5-super-vl:free`** (1M ctx, image input, structured output) — verified live on 2026-11-27.
- `OPENROUTER_FALLBACK_MODELS`: `google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,openrouter/free`. Fallback is used **only if the primary errors before any result is written**; never to "improve" an already cached result.
- Free-tier reality: ~20 req/min and 50 req/day (1,000/day after $10 lifetime credits), models rotate, some providers may log prompts. Surface a quota indicator + privacy notice in the UI. Verify the model list at startup/deploy with `GET /api/v1/models?input_modalities=image` and log a warning if the configured model no longer supports images.

### 4.3 Many pages in exactly one request
No free OpenRouter model accepts native PDF input today, so:
1. Keep the **original PDF and full-resolution page JPEGs** in Storage (unlimited pages, used by the viewer/zoom).
2. For the LLM, create optimized copies: long edge ≤1600px, JPEG quality ~0.72, ≤~1.2 MB each.
3. If page count exceeds `MAX_LLM_IMAGES` (default 12), tile 2–4 pages into composite images at high canvas resolution so each page stays legible; send **one** request containing the text prompt + all image parts. Composite size and `MAX_LLM_IMAGES` are env-configurable.
4. Safety ceiling `MAX_EVAL_PAGES` (default 60) with a clear user message above it; Storage itself has no page cap. A user needing finer accuracy can explicitly start a new evaluation for a page range (that is a new, user-initiated call).

### 4.4 Idempotency / zero-cost read path
- Client generates `crypto.randomUUID()` for the evaluation **before** upload.
- Insert row with `status='pending'` keyed by `(user_id, id)`. On duplicate POST, return the existing row/result — never call the LLM again.
- Evaluator: `select result, status, llm_attempts` → if `result != null`, return it immediately. Otherwise `status='processing'`, `llm_attempts++`, perform the single call, Zod-parse, `update result=…, status='ready'`, insert `llm_usage`.
- Failure → `status='failed'`, error text; no result written. User can retry manually (new attempt, still one call per attempt) or create a fresh evaluation.
- `GET /api/evaluations/[id]` and `GET /api/evaluations` **must not import the OpenRouter client at all**; enforce with a test that spies on `fetch`.
- Signed image URLs are minted per read (TTL 1h) and cached client-side until expiry — no tokens involved.

---

## 5. Marksheet scanner (new feature)

New client-only module `src/lib/scanner/useScanner.ts` + `src/components/scanner/*`:
- `navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } } })`.
- Prefer `ImageCapture.takePhoto()` for true sensor-resolution capture; fallback to canvas `drawImage(video)` when unsupported (Safari).
- Per-page tray: thumbnails, drag-to-reorder, rotate ±90°, crop, delete, retake. Show captured resolution (e.g. "3840×2160") and warn if below 1600px long edge.
- Assemble with **`pdf-lib`** into a multi-page PDF; preserve page order and orientation; embed JPEGs without recompression.
- Actions: **Save PDF** (download, e.g. `marksheet-YYYY-MM-DD.pdf`) and **Evaluate now** (same PDF uploaded to Storage). No server-side PDF generation → stateless.
- Camera permission denied / no camera → inline fallback to "Choose photos from device" file input; multi-select supported.
- Local computer upload path: accept existing PDF (any page count) or JPG/PNG/WebP images; same downstream pipeline.

---

## 6. Feature set (prioritized)

**P0 — production baseline**
- Email + password signup/login + logout; forgot/reset password and in-app password change; all routes behind auth (middleware); per-user RLS.
- Scanner → PDF → upload → single-call evaluation → durable history.
- History page with search, subject/student filters, date sort, status badges, pagination.
- Review page (existing viewer) now loads cached JSONB + signed URLs; manual mark override (PATCH) with "edited" badge.
- Delete evaluation (row + Storage objects).

**P1 — useful extras**
- Dashboard summary cards: total evaluations, average score %, this-week count, recent activity.
- Rename/title, student name, subject, tags on evaluation; inline edit in history.
- Export: evaluation report PDF (questions, marks, feedback, thumbnails) and CSV of scores.
- Re-evaluate button (explicit new evaluation + new LLM call) with confirmation showing token/call cost is fresh.
- `llm_usage` table + usage/quota widget (calls today, model used, cost = $0).
- Bundle `pdf.worker.min.mjs` locally instead of CDN.

**P2 — after core is stable**
- Class/subject folders to make `/classroom` and `/assignments` real (group evaluations by subject/tag).
- Batch evaluate multiple marksheets in one session (one LLM call per marksheet, queued).
- Shareable read-only review link via short-lived signed token (never public bucket).
- OCR text search over `transcribedAnswer` (Postgres `pg_trgm` / full-text index) — no LLM, no extra tokens.

---

## 7. File-level changes

**Remove / replace**
- `src/lib/storage/inMemoryStore.ts` — delete.
- `src/lib/storage/history.ts` — delete (localStorage history gone).
- `src/app/api/process/route.ts` — replace with RESTful `src/app/api/evaluations/**` + `/api/uploads/sign`.
- `src/lib/gemini/*` — replace with `src/lib/openrouter/{client,prompts,schemas}.ts`.
- `src/store/session.ts` — remove Zustand dependency; wizard uses component state/context only.
- Hardcoded user/school in `src/components/layout/AppShell.tsx` → real profile from Supabase.

**Add / modify**
- `supabase/migrations/0001_init.sql` — schema + RLS + storage policies.
- `src/lib/supabase/{client,server,middleware}.ts` — typed Supabase clients.
- `src/middleware.ts` — refresh auth cookie, protect `/`, `/library`, `/mapping/*`, `/dashboard`.
- `src/app/auth/callback/route.ts` — email confirmation / recovery code exchange; `src/app/login/page.tsx` — signup + sign-in form; `src/app/forgot-password/page.tsx`; `src/app/reset-password/page.tsx`.
- `src/app/api/uploads/sign/route.ts` — signed upload URLs, path validation.
- `src/app/api/evaluations/route.ts` — POST (single call) + GET (list).
- `src/app/api/evaluations/[id]/route.ts` — GET / PATCH / DELETE.
- `src/lib/scanner/*`, `src/components/scanner/*`, `src/app/scan/page.tsx` (or integrated into `/`).
- `src/lib/pdf/rasterize.ts` — raise caps, keep originals, add LLM-optimized + composite generation; local worker.
- `src/lib/mapping/normalize.ts` — adapt to merged single-response shape.
- `src/app/library/page.tsx` — server-driven history with filters/pagination.
- `src/app/mapping/[id]/page.tsx` — fetch cached result + signed URLs, no base64 in client state.
- `src/components/layout/AppShell.tsx` — real nav: Dashboard / Scan & Evaluate / Library / Settings; avatar from profile.
- `.env.example`, `README.md` (setup + deploy), `vercel.json` (optional), Vitest/Playwright configs.
- `package.json`: remove `@google/generative-ai`, `zustand`, `uuid`; add `@supabase/supabase-js`, `@supabase/ssr`, `pdf-lib`; dev: `vitest`, `@playwright/test`.

---

## 8. Implementation phases & acceptance criteria

| Phase | Work | Done when |
| --- | --- | --- |
| **0. Foundations** | Env template, deps, Supabase clients, types, remove dead state code | `npm run build && npm run lint` pass; no `inMemoryStore`/localStorage references remain |
| **1. Auth + DB** | Migration, RLS, email + password auth, reset flow, middleware, profile shell | Two test users cannot read each other's rows (RLS test); signup/login/reset works on preview deploy |
| **2. Scanner + upload** | Camera capture, page tray, pdf-lib assembly, signed uploads | 25-page scan downloads as valid PDF and lands in Storage under user folder; local PDF upload works |
| **3. Single-call evaluator** | Merged prompt/schema, OpenRouter client, idempotent POST | One evaluation = exactly 1 OpenRouter request (network spy); Zod failure → `failed`, no result; retry safe |
| **4. Durable history + review** | GET list/detail, signed URLs, viewer rewiring, PATCH/DELETE | After reload/logout/redeploy, evaluation still opens; **100 GETs → 0 OpenRouter calls** (test) |
| **5. Extra features** | Dashboard, filters, tags, export, usage widget, re-evaluate | All P1 items usable end-to-end; exports open correctly |
| **6. Production hardening** | Tests, rate-limit handling, error UX, privacy notice, deploy docs | CI green; README deploy steps; no secrets in client; storage cleanup verified |

---

## 9. Testing strategy

- **Unit (Vitest):** merged prompt schema Zod fixtures; `mergeExtraction` parity with old output; page-compositing layout math; signed-path validation.
- **Integration:** mock Supabase + OpenRouter `fetch`; assert duplicate POST returns cache without calling LLM; assert `PATCH` doesn't call LLM; assert failed LLM leaves no result.
- **RLS:** two users, direct PostgREST calls — cross-user select/update/delete must fail.
- **E2E (Playwright):** email + password signup/login (confirm-email on and off), forgot/reset flow, scan → PDF → upload → evaluate → view → refresh → history; **assert OpenRouter call count == 1** after all view operations.
- **Manual checks:** 30-page mixed-orientation marksheet; camera-denied fallback; expired signed URL refresh; free-model retirement (configure fallback).

---

## 10. Risks & mitigations

| Risk | Mitigation |
| --- | --- |
| Free models rotate / retire | Env-configurable model + fallback list + startup catalog check; no hardcoded dependence on one ID |
| Free-tier 50/day limit | Cache-first architecture means views cost 0; queue UI + quota indicator; one call per evaluation |
| Handwriting accuracy on free VLMs | High-res originals in Storage, LLM-optimized copies, composite tiling, manual mark override, explicit re-evaluate |
| Student data privacy on free providers that may log prompts | Consent/privacy notice before first evaluation; avoid uploading PII beyond name/roll; option to point at a paid/private model via env |
| Large multi-page images in one request | Page compositing + `MAX_LLM_IMAGES` + payload size guard; originals never sent through the API |
| Supabase free project pauses when idle | Documented; acceptable for dev, recommend paid tier for production |
| Signed URL expiry mid-review | Client refreshes on 401/expiry; server mints fresh URLs on every detail GET |
| Camera API unavailable | File-input fallback for multi-photo selection |

---

## 11. Open items (need your input before Phase 3)

1. **Subjects/classes:** do you want a fixed subject list (Maths, Physics, Chemistry, Biology, English…) or free-text tags? (Default: free-text tags, P2 folders.)
2. **Report branding:** should the exported PDF include school name/logo from the profile, or stay generic? (Default: generic + title/student/date.)
3. **Supabase project:** will you provide project URL + keys, or should I scaffold everything and leave `.env.local` for you to fill? (Default: scaffold + `.env.example`.)
4. **Re-evaluate policy:** should re-evaluation replace the old result in-place (new call, same id) or create a separate evaluation record? (Default: **new record**, preserving history and the "1 call per record" invariant.)

---

## 12. Definition of done

- [ ] No in-memory session store, no temp files, no localStorage history.
- [ ] Every user sees only their own evaluations (Auth + RLS).
- [ ] Scanner produces a valid multi-page PDF and can evaluate it directly.
- [ ] Local PDF and scanned PDF both supported, any page count (safety ceiling documented).
- [ ] Exactly one OpenRouter call for the first evaluation; result cached in `evaluations.result`.
- [ ] 1,000 review/history views = 0 LLM calls, 0 tokens.
- [ ] Manual mark edits, delete, filters, dashboard, export implemented.
- [ ] Tests, README, `.env.example`, deployment verified on a preview URL.

---

# 13. Deep-dive remediation plan (requested follow-up)

This section turns each identified problem and risk into an implementable work item: affected files → exact change → acceptance test. Work items are numbered so they can become GitHub issues in order.

## 13.1 Problems — exact fixes

### D1 — Ephemeral state (Map + temp files + localStorage)

**Affected files:** `src/lib/storage/inMemoryStore.ts`, `src/lib/storage/history.ts`, `src/app/api/process/route.ts` (all four handlers), `src/app/page.tsx` (the base64 override block at lines ~67–75), `src/app/library/page.tsx`, `src/app/mapping/[id]/page.tsx`, `src/lib/types.ts`, `src/store/session.ts`.

**Steps**
1. Add `evaluations` and `evaluation_pages` tables (§3). `result JSONB` becomes the single source of truth for grading; `storage_path` replaces page URLs.
2. Delete `inMemoryStore.ts` entirely. Its `saveSession/updateSession/getSession/getStoredSession/deleteSession/listSessions` map 1:1 to Supabase queries scoped by `user_id`.
3. Delete `history.ts` entirely. `/library` becomes a server-driven fetch (`GET /api/evaluations`), not `loadSessions()`.
4. Delete the temp-file writer `writePagesToTemp()` (lines 27–46) and the `?file=1` branch of `GET` (lines 128–150). Pages arrive via signed upload and are read via `createSignedUrl()`.
5. In `src/app/page.tsx`, remove the comment and code that replaces server URLs with original data URLs. The review page must load from `/api/evaluations/[id]`.
6. In `src/app/mapping/[id]/page.tsx`, remove the `getSession(id)` localStorage fallback. Resolve strictly: server cache → 404.
7. Drop `zustand` and delete `src/store/session.ts`; the wizard uses local React state. Nothing user-owned may live in browser storage.
8. Remove `fs`, `path`, `os` imports from all route handlers; add a lint rule / grep check that fails if they reappear.

**Acceptance criteria**
- Kill the Next server, restart it, and restart the Supabase project: every evaluation still opens with pages and grades.
- Sign in on a second browser/device: same history appears.
- `rg "inMemoryStore|aivaluate:sessions|os\.tmpdir|localStorage" src/` returns nothing.
- Two concurrent Next instances both serve the same evaluation (sticky sessions are not required).

---

### D2 — Two LLM calls, no cache, fragile non-portable history

**Affected files:** `src/lib/gemini/client.ts`, `src/lib/gemini/prompts.ts`, `src/lib/gemini/schemas.ts`, `src/app/api/process/route.ts`, new `src/lib/openrouter/*`.

**Steps**
1. Concatenate the intent of `QUESTION_EXTRACT_PROMPT` and `ANSWER_MAP_PROMPT` into one `EVALUATE_MARKSHEET_PROMPT`. One JSON object returns `questions[]` (with `maxMarks` **and** `awardedMarks`, `status`, `feedback`, `transcribedAnswer`, `regions[]`), `unmatchedAnswers[]`, `overallSummary`.
2. Replace `generateJson()` (currently called twice, each with one retry = up to 4 requests) with `evaluateOnce()` in `src/lib/openrouter/client.ts`: a single `fetch` to `/chat/completions`, one Zod parse, one `llm_usage` insert. **No automatic retry** after a partial success; retries are user-initiated.
3. Add the idempotency gate at the top of `POST /api/evaluations`:
   ```ts
   const existing = await supabase.from("evaluations")
     .select("result,status").eq("id", id).eq("user_id", user.id).single();
   if (existing.result) return NextResponse.json({ evaluation: existing });
   ```
4. Persist the final `ProcessResult` (same shape as `src/lib/types.ts`) in `result JSONB`. `GET` handlers import only Supabase — never `openrouter/client`.
5. Record `model`, prompt/completion tokens, and `cost_usd` from the OpenRouter response `usage` field into `llm_usage`.
6. Keep `mergeExtraction()` / normalization as a pure post-processing function over the single response so `QuestionCard` and `AnswerViewer` need no redesign.

**Acceptance criteria**
- Playwright network spy: one evaluation → exactly **1** request to `openrouter.ai`.
- Posting the same `id` twice → 1 OpenRouter request total, second response served from DB.
- 100 sequential `GET /api/evaluations/[id]` + 100 reloads of `/library` → **0** OpenRouter requests.
- Signing out and back in preserves the result; no base64 blobs in localStorage.

---

### D3 — Hard caps 10 MB / 12 pages / 1100 px

**Affected files:** `src/lib/pdf/rasterize.ts` (lines 3–5, 54–56, 61), `src/app/api/process/route.ts` (lines 60–68), `next.config.ts` (`bodySizeLimit: "20mb"`), `src/components/upload/Dropzone.tsx` (validation messages).

**Steps**
1. Stop sending files as base64 JSON through a Route Handler. Add `POST /api/uploads/sign` returning short-lived signed upload URLs; the browser uploads directly to Supabase Storage. `next.config.ts` body limit becomes irrelevant — remove the stale `serverActions` setting.
2. New limits: `MAX_FILE_BYTES = 100 MB` per document, `MAX_IMAGE_BYTES = 25 MB`, no Storage page cap, `MAX_EVAL_PAGES = 60` (configurable, LLM only), `MAX_LLM_IMAGES = 12` (configurable).
3. Keep **two representations**:
   - `original`: camera/PDF page at native resolution (long edge up to 4000 px, JPEG q0.85 or PNG) → Storage → review/zoom/export.
   - `llm`: long edge ≤1600 px, q0.72, ≤1.2 MB per image → OpenRouter.
4. For >`MAX_LLM_IMAGES`, build composite sheets (2–4 pages per canvas at ~2400×3200) so each page still renders ≥1200 px; pass all sheets in the **same** single request.
5. Validate on the server too (signed upload paths + page count), never trust client-side checks. Update Dropzone copy: "Up to 100 MB, any page count".

**Acceptance criteria**
- A 40-page, 60 MB scanned PDF uploads, evaluates, and every page zoom shows legible full-resolution content.
- A 100-page PDF stores and appears in history; if above the configurable LLM ceiling, UI shows a clear, actionable message and no crash.
- No request body to a Route Handler exceeds ~1 MB (only metadata).

---

### D4 — No per-user isolation; hardcoded identity in `AppShell.tsx`

**Affected files:** `src/components/layout/AppShell.tsx` (NAV lines 24–30, school line 117, avatar/user lines 188–195), `public/avatar.png`, `src/app/login/page.tsx`, `src/app/forgot-password/page.tsx`, `src/app/reset-password/page.tsx`, `src/app/auth/callback/route.ts`, `src/middleware.ts`, `src/app/settings/page.tsx`, `src/lib/auth/*`, `supabase/migrations/0002_signup_school.sql`.

**Steps**
1. Add `@supabase/ssr` cookie-based email + password auth (`signUp`, `signInWithPassword`, `resetPasswordForEmail`, `updateUser`). `middleware.ts` refreshes sessions and redirects unauthenticated users from `/`, `/library`, `/mapping/*`, `/dashboard`, `/scan`.
2. On signup, store `display_name` and optional `school` in `auth.users.raw_user_meta_data`; the `handle_new_user` trigger copies them into `profiles`. Password reset uses `/auth/callback?next=/reset-password`.
3. Make `AppShell` accept `{ user: { displayName, school, email } }` (or read from a server component) and render it. Replace line 117 with `{profile.school ?? "Add your school in Settings"}` and line 195 with `{profile.displayName}`. Avatar falls back to initials when no image exists; delete the bundled `avatar.png` or keep it only as a decorative default for logged-out pages.
4. Replace placeholder nav with real routes: Dashboard (`/dashboard`), Scan & Evaluate (`/`), Library (`/library`), Settings (`/settings`). Keep `/home`, `/classroom`, `/assignments` as redirects or build them in P2.
5. Every DB query includes `.eq("user_id", user.id)` **and** RLS is enabled — defense in depth.
6. Add a settings form for display name/school; no PII is sent to OpenRouter except an optional student label.

**Acceptance criteria**
- Unauthenticated `/library` → redirect to `/login`.
- User A cannot see, edit, or delete user B's evaluation via UI or direct API/PostgREST calls (401/404, never 403-with-data).
- `rg "Madhur|DPS|Delhi Public School" src/` returns nothing.

---

### D5 — PDF worker from unpkg CDN

**Affected file:** `src/lib/pdf/rasterize.ts` lines 50–51.

**Steps**
1. Install the exact pinned `pdfjs-dist` version already in the lockfile (`4.10.38`) and copy `node_modules/pdfjs-dist/build/pdf.worker.min.mjs` into `public/pdf/pdf.worker.min.mjs` via a `prebuild`/`postinstall` script (or use `import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url"` if the bundler config supports it).
2. Set `pdfjs.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs"`.
3. Remove the template-string CDN URL. Add a CSP (`script-src 'self'`) able to block third-party script loads in production.

**Acceptance criteria**
- DevTools Network shows zero `unpkg.com` requests; PDF rasterization works with the network tab set to Offline after initial page load.
- Worker version matches the bundled `pdfjs-dist` version (assert in a unit test or build script).

---

### D6 — Unvalidated, unauthenticated `PUT`/`DELETE`

**Affected file:** `src/app/api/process/route.ts` lines 162–192 (entire legacy route is removed).

**Steps**
1. Delete `/api/process` completely; new handlers under `src/app/api/evaluations/[id]/route.ts`.
2. Each handler starts with `const { user } = await getUser()`; no session → `401`. Ownership is enforced by `.eq("user_id", user.id)` and RLS; a missing row returns `404` (no existence leak).
3. `PATCH` validates with Zod and whitelists only `title`, `studentName`, `subject`, `tags`, and `result` (manual mark overrides). Reject unknown fields and clamp `awardedMarks` to `[0, maxMarks]`.
4. `DELETE` first verifies ownership, then deletes Storage objects with the service-role client, then deletes the row — log failures for a cleanup job. Never trust a client-supplied storage path.
5. Add simple per-user rate limits on mutating endpoints (e.g. 30 writes/min) and structured error responses (`{ error: { code, message } }`).

**Acceptance criteria**
- Unauthenticated `PATCH`/`DELETE` → 401; another user's id → 404.
- Malformed bodies → 400 with Zod field errors.
- After delete, no orphan objects remain in the user's Storage folder; other users' objects untouched.

---

## 13.2 Risks — concrete mitigations

| Risk | Concrete implementation | Guard / test | Acceptance signal |
| --- | --- | --- | --- |
| Free models rotate / retire | `OPENROUTER_MODEL` + `OPENROUTER_FALLBACK_MODELS` env list; `src/lib/openrouter/catalog.ts` calls `GET /api/v1/models?input_modalities=image` on deploy/startup and logs a warning if the configured model is missing or no longer image-capable; fallback only on pre-result errors; README documents how to change models in one line. | Unit test with a stubbed catalog where the primary model lacks `image` → fallback selected; CI job queries live catalog and fails loudly on mismatch. | Changing one env var switches models with no code edit; no hardcoded Gemini ID remains. |
| Free-tier 50/day limit | `llm_usage` rows count successful calls; `GET /api/usage` returns today's count; UI quota chip + disabled "Evaluate" with explanation when limit is approached; serialize evaluations with a simple queue; handle OpenRouter `429`/`402` with a friendly, non-retrying message. Cache-first reads mean views never consume quota. | Integration test: 429 response → UI error, no auto-retry loop; usage widget shows correct count from fixtures. | 100 history/review views leave `llm_usage` unchanged; user sees remaining free calls before submitting. |
| Handwriting accuracy on free VLMs | Native-resolution originals in Storage; LLM copies optimized; composite tiling keeps ≥1200 px/page; prompt explicitly asks for per-question transcription + bounded marks; Zod clamps marks and normalizes statuses; "Edit marks" UI on every question; explicit "Re-evaluate" creates a new record with a new call. | Golden-file test with 2 scanned handwriting samples asserts reasonable question count/marks; E2E edits a mark and confirms PATCH persists without an LLM call. | Teacher can correct any wrong grade in <2 clicks; corrected value survives reload. |
| Student data privacy on free providers | Consent checkbox + plain-language notice before the first evaluation ("page images are sent to OpenRouter; some free providers may log prompts"); avoid sending anything but the marksheet and optional student label; private Storage bucket only; env-switchable model so a school can point to a paid/private endpoint; documented deletion path via `DELETE`; no public URLs. | E2E: submit is blocked until consent is checked; RLS test confirms no cross-tenant reads; audit of outbound payload confirms only page images + prompt. | Consent recorded in `evaluations.consent_at`; deleting an evaluation removes both row and objects. |
| Large multi-page images in one request | `src/lib/pdf/compose.ts` implements tiling + downscaling; `MAX_LLM_IMAGES`, `MAX_EVAL_PAGES`, `MAX_LLM_PAYLOAD_BYTES` env guards checked **before** the OpenRouter call; direct-to-Storage uploads mean originals never traverse the API; skip blank pages only with an explicit flag. | Unit test: 60-page fixture produces ≤12 composite images, each ≤2 MB; payload guard test rejects oversized set with a clear error. | 60-page evaluation completes as one request; no 413/timeout; originals remain full-resolution in Storage. |
| Supabase free project pauses when idle | README documents free-tier pausing and the recommended paid tier; health check pings `/api/health` (DB + Storage + model catalog) and shows a banner on failure; retry with backoff on cold-start 5xx; `.env.example` clearly separates dev from production credentials. | Smoke test against a paused project shows the banner instead of a blank page; health endpoint returns per-dependency status. | Ops runbook exists; users see a clear "waking up" state, not a crash. |
| Signed URL expiry mid-review | Server mints fresh signed URLs on **every** `GET /api/evaluations/[id]` (TTL 3600 s default); response includes `expiresAt`; `useSignedPages` hook refreshes when `Date.now() > expiresAt - 60s` or on a 401/403 image error; viewer keeps the cached JSONB result while refreshing URLs. | E2E with `SIGNED_URL_TTL_SECONDS=2`: leave review open >2 s, images still render after refresh; zero LLM calls during refresh. | No broken images on long review sessions; URL refresh never triggers a re-evaluation. |
| Camera API unavailable | Feature-detect `navigator.mediaDevices?.getUserMedia` and `window.ImageCapture`; require HTTPS/localhost; if absent, show "Choose photos from device" multi-file input with the same page tray; explicit, actionable errors for `NotAllowedError`, `NotFoundError`, `NotReadableError`. | Playwright stubs `getUserMedia` to reject → fallback input appears; capture flow test with a fake media stream. | Scanner works on desktop Chrome, Safari, and permission-denied states; no blank screen. |

## 13.3 Ordering & traceability

| Work item | Phase in §8 | Depends on |
| --- | --- | --- |
| D1 (stateless persistence) | 0 → 4 | DB migration (Phase 1) |
| D2 (one call + cache) | 3 | D1, D6 |
| D3 (caps + direct upload) | 2 | D1 |
| D4 (auth + identity) | 1 | DB migration |
| D5 (local worker) | 2 | — |
| D6 (authorized mutations) | 1 → 3 | D4 |
| All risk mitigations | 5 → 6 | Their parent work item above |

**Final verification gate:** the §12 checklist plus `npm run lint`, `npm run build`, Vitest, Playwright, and RLS tests all green on a clean checkout with only `.env.example` filled in.
