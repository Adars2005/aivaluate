# aivaluate — production-ready marksheet evaluator

Next.js 15 + Supabase (Postgres / Storage / Auth) + OpenRouter free vision models.
One AI call per evaluation, cached forever. History and page images live in the
user's account — not in browser storage, server memory, or temp files.

**Business plan:** see [`business-plan.md`](business-plan.md) for pricing, go-to-market,
the path to ₹1 lakh/month and the 12-month execution roadmap.

**Live deployment:** <https://aivaluate-lac.vercel.app> · **GitHub:** <https://github.com/Adars2005/aivaluate>
· **Vercel project:** `aivaluate`.

---

## Quick start — run these in order

> **Windows / PowerShell note:** if `npm` fails with
> `npm.ps1 cannot be loaded because running scripts is disabled`, use `npm.cmd`
> everywhere below (e.g. `npm.cmd install`). Node 20+ is required.
>
> To keep typing `npm` normally, allow scripts for the current terminal only:
>
> ```powershell
> Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
> ```
>
> This affects only that PowerShell window and is undone when you close it.

### 1. Install dependencies

```bash
cd aivaluate
npm install
```

`postinstall` copies the pinned `pdfjs-dist` worker into `public/pdf/`, so there
is no CDN dependency at runtime.

### 2. Create `.env.local`

```bash
cp .env.example .env.local
# Windows: Copy-Item .env.example .env.local
```

Open `.env.local` and fill in at minimum:

| Variable | Where to get it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same |
| `SUPABASE_SERVICE_ROLE_KEY` | same — **server only**, never prefix with `NEXT_PUBLIC_` |
| `OPENROUTER_API_KEY` | https://openrouter.ai/keys |

Optional values with working defaults are documented in `.env.example`
(`OPENROUTER_MODEL`, `MAX_EVAL_PAGES`, `OPENROUTER_DAILY_LIMIT`, etc.).

### 3. Apply the database schema

**Option A — SQL editor (simplest):** open
[`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql), paste
it into the Supabase SQL editor, and run it. Then run
[`supabase/migrations/0002_signup_school.sql`](supabase/migrations/0002_signup_school.sql)
the same way. Run them in order — `0002` only updates the signup trigger.

**Option B — Supabase CLI:**

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

**Option C — one-command migration (this repo):** add a
`SUPABASE_ACCESS_TOKEN` from
[Supabase Account → Access Tokens](https://supabase.com/dashboard/account/tokens)
to `.env.local`, then run:

```bash
npm run db:apply
```

The script applies every `supabase/migrations/*.sql` file in order through the
Supabase Management API. It does not print the token.

This creates `profiles`, `evaluations`, `evaluation_pages`, `llm_usage`, all RLS
policies, the private `marksheets` Storage bucket with path policies, and the
signup trigger. `0002` stores the school entered at signup.

`supabase/config.jsonc` is included for optional local development with
`npx supabase start` (requires Docker Desktop with WSL2/virtualization enabled).
If you only use the hosted Supabase project, you can ignore it.

### 4. Enable email + password auth

In Supabase: **Authentication → Providers → Email → enable**. Password sign-up,
sign-in and reset are implemented in the app.

Then open **Authentication → URL Configuration** and set:

```
Site URL:      https://aivaluate-lac.vercel.app
Redirect URLs: http://localhost:3000/**
               http://127.0.0.1:3000/**
               https://aivaluate-lac.vercel.app/**
```

If the Site URL is left as `http://localhost:3000`, confirmation and reset
emails open `localhost` and show **“This site can’t be reached”**. Fix the Site
URL, then request a fresh email; old links cannot be reused.

For confirmation emails opened on a different device (desktop signup → phone
email), use the included cross-device endpoint in **Authentication → Email
Templates → Confirm signup**:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm email</a>
```

For production, add the deployed origin and
`https://aivaluate-lac.vercel.app/auth/callback` as an allowed redirect URL.
The included helper does this automatically:

```bash
npm run auth:configure
```

It needs the same `SUPABASE_ACCESS_TOKEN` used by `npm run db:apply`.

Email confirmation is **recommended for production**: new users must click the
link before their first sign-in. For fast local testing you can turn
**Confirm email** off in the Email provider settings; sign-up then logs the user
in immediately. Password reset emails use the same callback and land on
`/reset-password`.

### 5. Run the local verification suite

```bash
npm run doctor
npm run typecheck
npm run lint
npm test
npm run build
```

`npm run doctor` checks `.env.local`, Supabase auth/database/bucket, and the
OpenRouter key/model catalog **without printing secrets and without making an LLM
call**. Fix any `FAIL` lines before continuing. All four other commands should
pass. `npm test` runs 26 unit/integration tests, including a mocked
`runEvaluation()` test that proves a cache hit makes **zero** LLM calls, plus
auth validation/error tests and a no-retry 429 provider-error test.

### 6. (Optional) verify RLS with two users

```bash
supabase db test
```

This runs [`supabase/tests/rls.sql`](supabase/tests/rls.sql), which creates two
temporary users and proves cross-account reads and updates return zero rows.
You can also paste that file into the SQL editor of a disposable project.

### 7. Start the app

```bash
npm run dev
```

Open http://localhost:3000. Create an account with your email and password (or
sign in), upload a marksheet (or scan pages with the camera), and evaluate.
Forgot-password and in-app password change are also wired to Supabase Auth.

### 8. Check health

```bash
curl http://localhost:3000/api/health
# Windows: Invoke-RestMethod http://localhost:3000/api/health
```

A healthy response has `"ok": true` and every check reported as `"ok"`.

### 9. Production build

```bash
npm run build
npm start
```

Set the same environment variables in your host (Vercel or any Node host) and
add the deployed `/auth/callback` URL to Supabase's allowed redirect URLs.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server with Turbopack |
| `npm run build` | Production build (copies the PDF worker first) |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit + integration tests |
| `npm run doctor` | Preflight: env vars, Supabase tables/bucket/auth, OpenRouter key/model catalog (no secrets printed, no LLM call) |
| `npm run db:apply` | Apply `supabase/migrations/*.sql` to the hosted project via the Management API (needs `SUPABASE_ACCESS_TOKEN`) |
| `npm run auth:configure` | Set hosted Supabase Site URL and redirect allow list for localhost + Vercel (needs `SUPABASE_ACCESS_TOKEN`) |

---

## How the single-call guarantee works

- The browser creates an evaluation id (`crypto.randomUUID()`), uploads the
  original PDF and page JPEGs directly to Supabase Storage via short-lived
  signed URLs, then creates a row via `POST /api/evaluations/draft`.
- `POST /api/evaluations` checks `evaluations.result` first. On a cache hit it
  returns immediately. On a miss it downloads the optimized page images, calls
  `evaluateOnce()` exactly once, validates the JSON with Zod, normalizes it into
  `ProcessResult`, and writes it to `result JSONB` plus an `llm_usage` row
  (`cost_usd = 0` for `:free` models).
- Read paths (`GET /api/evaluations`, `GET /api/evaluations/[id]`) import only
  Supabase. They mint short-lived signed URLs for private images and return the
  cached JSONB. No LLM client is imported, so viewing an evaluation 1,000 times
  costs 0 tokens.
- All LLM work goes through `src/lib/evaluations/runEvaluation.ts`, which also
  enforces `OPENROUTER_DAILY_LIMIT` before any token is spent.
- A failed call leaves the row as `failed`. There is no automatic retry loop;
  use the explicit **Re-evaluate** button to create a new record with one fresh
  call, preserving the old result.

## Multi-page marksheets

- Camera capture uses `ImageCapture.takePhoto()` where available, falling back
  to a canvas frame. The page tray supports reorder, rotate and delete;
  `pdf-lib` assembles the pages into a single PDF in the browser.
- Uploaded PDFs are rasterized up to 4000px long edge (JPEG q0.85) and stored at
  that resolution for zoom/export. LLM copies are ≤1600px / q0.72.
- Beyond `MAX_LLM_IMAGES` (default 20), pages are tiled into composite sheets.
  A `sheet_map` column records each original page's cell so region coordinates
  can be mapped back to the original page before display.
- Safety ceiling: `MAX_EVAL_PAGES` (default 60). Storage itself has no page cap.

## Deployment notes

- Set all environment variables in the host. `SUPABASE_SERVICE_ROLE_KEY` must
  stay server-side; every route re-checks `auth.uid()` before using it.
- Production URL: <https://aivaluate-lac.vercel.app>. Add the deployed origin
  and `/auth/callback` URL to Supabase Auth settings (`npm run auth:configure`
  does this), then redeploy if the site URL changes.
- The Vercel project is connected to the GitHub repo, so a push to `main`
  auto-deploys. Manual production deploy: `npx vercel --prod`.
- Supabase free projects pause when idle; `GET /api/health` reports dependency
  status. Upgrade the project for production uptime.
- Free OpenRouter models rotate. The configured model is checked against the
  live catalog before the single request; a retired model is swapped for a
  fallback entry before any token is spent.
- OpenRouter's free-model tier currently caps the whole account at 50 requests
  per day. If that cap is hit, a failed evaluation shows a friendly "add credits
  or wait for the daily reset" message; the app does not retry automatically.
  The app's own per-user quota is controlled by `OPENROUTER_DAILY_LIMIT`.
- Live smoke status (2026-12-04): migrations, auth URLs, doctor checks, live
  email/password login, PDF upload, LLM-copy Storage, cached-result re-views
  (0 extra `llm_usage` rows) and delete cleanup are verified. The first real
  AI-graded result is possible: default OpenRouter free-tier quota (50/day) may be exhausted, but switch to Groq provider via `AI_PROVIDER=groq` and `GROQ_API_KEY` in `.env.local` (Qwen 3.8 vision model, max 3 images per request) to immediately continue grading.

## Known limitations / not yet implemented

- Batch evaluation, public share links and OCR full-text search are planned but
  not built.
- Playwright E2E is still pending; a manual live smoke test covered auth,
  upload/storage, cached reads and deletion. A live AI-graded result needs the
  OpenRouter free-tier daily quota to reset or account credits to be added; or switch to Groq provider (`AI_PROVIDER=groq` + `GROQ_API_KEY`) for immediate evaluation without quota wait.
- The PDF report is text-only (generated in-browser from cached JSONB); it does
  not embed the original page images.
- Free vision providers may log prompts. The UI requires consent before the
  first evaluation. Use a paid/private OpenRouter model via `OPENROUTER_MODEL`
  if student data policy requires it.
