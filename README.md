# Remindly — Email Reminder App

A static React + TypeScript frontend (hosted on GitHub Pages) backed by Supabase (auth, database, scheduled Edge Functions) and Resend (email delivery). Reminders are delivered by email independently of the browser, via a Supabase Cron job that runs every minute.

## 1. Project overview

Users register, log in, and create one-time reminders with a title, description, date, time, and timezone. A scheduled backend process checks for due reminders every minute and emails the user through Resend — this keeps working even if the browser is closed or the device is off, because it runs entirely inside Supabase.

## 2. Technology stack

| Component | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite |
| Styling | Tailwind CSS v4 |
| Routing | React Router v7 |
| Forms / validation | React Hook Form + Zod |
| Backend | Supabase (Postgres, Auth, Edge Functions, Cron) |
| Email | Resend |
| Hosting | GitHub Pages (via GitHub Actions) |

## 3. Prerequisites

- Node.js 22+ and npm
- A Supabase project (already created — this app does not create a new one)
- A Resend account and API key
- [Supabase CLI](https://supabase.com/docs/guides/cli) (invoked here via `npx supabase`, no global install required)

## 4. Local setup

```bash
npm install
cp .env.example .env.local
# edit .env.local with your Supabase URL and publishable (anon) key
npm run dev
```

### Required local commands

```bash
npm run dev        # start the Vite dev server
npm run build       # type-check and build for production
npm run preview     # preview the production build locally
npm run lint         # oxlint
npm run typecheck    # tsc --noEmit
npm run test          # vitest unit tests (DST/timezone logic, etc.)
```

## 5. Environment variables

### Frontend (`.env.local`, not committed)

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<anon/publishable key>
```

Both values are found in the Supabase dashboard under **Settings → API**. Neither is secret — they are safe to embed in a static frontend build and are also configured as GitHub Actions **repository variables** (not secrets) for the deploy workflow — see section 9.

### Backend (Supabase Edge Function secrets — never put these in the frontend)

```text
RESEND_API_KEY              Your Resend API key
RESEND_FROM_ADDRESS         Verified sender address (or onboarding@resend.dev for testing)
DASHBOARD_URL                Public URL of the deployed frontend, used in email links
SCHEDULED_FUNCTION_SECRET    Random secret shared only between pg_cron and process-reminders
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically by Supabase to every Edge Function — you do not need to set them yourself.

Set backend secrets with the Supabase CLI (never commit these, never paste them into chat with an AI assistant):

```bash
npx supabase secrets set RESEND_API_KEY=... RESEND_FROM_ADDRESS=... DASHBOARD_URL=... SCHEDULED_FUNCTION_SECRET=...
```

## 6. Supabase configuration

### 6.1 Link the CLI to your existing project

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
```

### 6.2 Apply database migrations

Migrations live in `supabase/migrations/` and are applied in filename order. If your network allows a direct Postgres connection:

```bash
npx supabase db push --linked
```

If that times out (common on corporate networks that block port 5432 outbound — direct Postgres access is not required for anything else in this app), apply each file manually instead:

1. Open the Supabase dashboard → **SQL Editor** → **New query**.
2. Paste and run each file in `supabase/migrations/` **in filename order** (they are timestamped, so sorting alphabetically is correct).
3. For `20261205000006_schedule_process_reminders.sql`, replace the two placeholders before running:
   - `<PROJECT_URL>` → your project's URL, e.g. `https://xxxx.supabase.co`
   - `<SCHEDULED_FUNCTION_SECRET>` → the same value you set as the `SCHEDULED_FUNCTION_SECRET` Edge Function secret

Migrations are additive only — they use `IF NOT EXISTS` / `CREATE OR REPLACE` and never drop existing tables, so they're safe to run against a project that may already have other data.

### 6.3 What the migrations create

- `public.reminders` — one row per reminder, RLS-protected so a user can only see/edit their own (`auth.uid() = user_id`).
- `public.reminder_notifications` — tracks email delivery status (`pending`/`processing`/`sent`/`failed`) separately from reminder completion status. RLS is enabled with **no policies**, so it is unreachable by the `anon`/`authenticated` roles — only Edge Functions using the service role key can read or write it directly.
- `claim_due_notifications(...)` — a `SECURITY DEFINER` function, callable only by `service_role`, that atomically creates and locks (`FOR UPDATE SKIP LOCKED`) due notification rows. This is what prevents duplicate emails if the cron job is ever invoked concurrently, and it re-validates that the reminder is still `pending` and its `scheduled_at` hasn't changed before claiming — so completing, cancelling, deleting, or rescheduling a reminder before send time reliably prevents the email.
- `mark_notification_sent` / `mark_notification_failed` — record the outcome of each Resend call, with exponential backoff on failure.
- `requeue_failed_notification(reminder_id)` — callable by any authenticated user, but only re-queues a notification for a reminder *they* own (checked server-side against `auth.uid()`, never trusting a client-supplied user ID).
- `list_my_notification_statuses()` — lets the dashboard show per-reminder delivery status without exposing the underlying table.
- A `pg_cron` + `pg_net` schedule that calls `process-reminders` every minute.

### 6.4 Deploy Edge Functions

```bash
npx supabase functions deploy process-reminders --no-verify-jwt
npx supabase functions deploy resend-notification
```

`process-reminders` is deployed with `--no-verify-jwt` because it's invoked by `pg_cron`/`pg_net`, not by a logged-in user — it authenticates the caller itself via the `x-scheduled-function-secret` header instead. `resend-notification` keeps standard JWT verification since it's called by an authenticated user from the dashboard.

## 7. Resend configuration

1. Create an account at [resend.com](https://resend.com).
2. **API Keys** → **Create API Key** → copy it (shown once) → set it as the `RESEND_API_KEY` Edge Function secret (section 5).
3. Choose a sender address:
   - **Testing**: `onboarding@resend.dev` (Resend's sandbox address — delivers only to the inbox you signed up with).
   - **Production**: verify your own domain under **Domains** in Resend, then send from an address on it.
4. Set the chosen address as `RESEND_FROM_ADDRESS`.

Free tier limits apply (see section 12 of the original implementation plan) — Resend's free plan currently allows a limited number of emails per day/month. Monitor usage in the Resend dashboard if you expect higher volume.

## 8. GitHub Pages deployment

1. Create a GitHub repository named `reminder-app` (or update `base` in `vite.config.ts` and the `basename` prop in `src/App.tsx`'s `BrowserRouter` if you use a different name — both must match the repo name).
2. Push this repository to GitHub.
3. In the repo settings: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. In **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

   (These are repository **variables**, not secrets — they are not sensitive and will be embedded in the public build. Do **not** add `RESEND_API_KEY` or any Supabase service role key here.)
5. Push to `main` — `.github/workflows/deploy.yml` will lint, type-check, test, build, and deploy automatically.
6. Once deployed, set `DASHBOARD_URL` (section 5) to the real Pages URL, e.g. `https://<your-github-username>.github.io/reminder-app/`, and update Supabase Auth's redirect URL allow-list (**Authentication → URL Configuration**) to include that same URL plus `/reset-password`.

### SPA routing on GitHub Pages

GitHub Pages serves static files with no server-side rewrites, so refreshing a deep route like `/reminder-app/some-page` would normally 404. This is handled by `public/404.html`, which GitHub serves for any unknown path; it redirects back to the app's base path with the original path encoded in a query string, and an inline script in `index.html` restores it before React Router mounts. **Limitation**: a hard refresh on a deep link costs one extra client-side redirect round-trip — this is a known constraint of static GitHub Pages hosting, not a bug.

## 9. Testing

```bash
npm run test       # vitest unit tests — currently covers timezone/DST conversion logic
npm run typecheck
npm run lint
npm run build
```

Timezone edge cases (spring-forward gaps, fall-back ambiguity, UTC date boundaries) are covered in `src/test/date-time.test.ts`. UI/manual end-to-end verification (registration → create reminder → wait for email → edit/complete) should be performed by hand against a deployed or local instance, per the acceptance scenario in the implementation plan.

## 10. Common errors and troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `Missing Supabase environment variables` at runtime | `.env.local` not created or missing keys | Copy `.env.example` to `.env.local` and fill in values |
| `supabase db push` hangs or times out | Outbound connections to Postgres port 5432 are blocked (common on corporate networks) | Apply migrations manually via the SQL Editor (section 6.2) |
| Emails never arrive | Cron not scheduled, wrong secret, or Resend sandbox restriction | Check `cron.job` in Supabase, verify `SCHEDULED_FUNCTION_SECRET` matches between the Edge Function secret and the SQL `net.http_post` header, and confirm you're sending to the address you signed up to Resend with (if using `onboarding@resend.dev`) |
| 404 on refreshing a dashboard route on GitHub Pages | Pages source not set to GitHub Actions, or `base`/`basename` mismatch | Confirm Pages source and that `vite.config.ts` `base` matches the repo name exactly |
| "Not authenticated" errors on reminder actions | Session expired | Log out and back in; the app redirects to `/login` automatically on an expired session |
| Confirmation email link redirects to a site that can't be reached | Supabase Auth **Site URL** doesn't match where the app is running | Authentication → URL Configuration → set Site URL to `http://localhost:5173/reminder-app/` for local dev (or your real Pages URL in production), and add the same with a trailing `/*` to Redirect URLs |
| Testing locally and don't want to deal with email confirmation yet | Email confirmation is enabled by default | Authentication → Sign In / Providers → Email → turn off "Confirm email" for local testing only. **Turn it back on before going live**, otherwise anyone can register with an email they don't own |

## 11. Security notes

- Row Level Security is enabled on `reminders`; policies enforce `auth.uid() = user_id` for every operation. The frontend never sends a trusted user ID — Supabase derives it from the verified JWT.
- `reminder_notifications` has RLS enabled with zero policies — it is completely inaccessible to the `anon`/`authenticated` roles. Only Edge Functions using the service role key, or the `SECURITY DEFINER` functions listed in section 6.3, can touch it, and those functions filter strictly by `auth.uid()`.
- `RESEND_API_KEY` and the Supabase service role key exist only as Edge Function secrets — never in frontend code, Vite env vars, or GitHub Actions build variables.
- User-supplied reminder titles/descriptions are HTML-escaped before being inserted into the notification email template (`supabase/functions/_shared/email-template.ts`) to prevent HTML/script injection into emails.
- The scheduled processor authenticates via a shared secret header, not a user session, and that secret is never exposed to the frontend.

## 12. Free-tier constraints

This app is designed to run entirely within the free tiers of GitHub Pages, Supabase, and Resend. It does not use a dedicated VM, a paid database, paid hosting, a paid scheduler, or a separate auth provider. Email volume and database usage are bounded by those providers' free-tier limits — review current limits on each provider's pricing page if you expect meaningful traffic, since this app provides no guarantee of unlimited sends or uptime. 
