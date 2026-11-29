# Wardrobe

A private, phone-first web app that digitises my wardrobe and links it to my colour analysis.
Spec: [`docs/spec.md`](docs/spec.md). Project conventions: [`CLAUDE.md`](CLAUDE.md).

**Status:** phase 1 (upload and tag).

## Setup

### 1. Supabase (free tier)

1. Create a project at supabase.com.
2. **SQL editor** → open
   [`supabase/migrations/20261129000000_phase1_items.sql`](supabase/migrations/20261129000000_phase1_items.sql),
   copy **its contents** (not the file name) into a new query, and click **Run**. It creates the `items` table,
   the private `photos` bucket and the access rules. Expect "Success. No rows returned". If Supabase warns about
   destructive operations, that's the `drop … if exists` lines; it's safe to run.
3. **Authentication → Users → Add user** → your email (tick "auto confirm").
4. **Authentication → Sign In / Providers** → turn **off** "Allow new users to sign up".
5. **Authentication → Emails → Magic Link** template: make sure the body includes `{{ .Token }}` so the email
   contains a code you can type into the app, e.g. `<p>Your code: <strong>{{ .Token }}</strong></p>`.
   (Codes matter for the home-screen app on iPhone, which doesn't share cookies with Safari.)
6. **Authentication → URL Configuration**: set Site URL to your Vercel production URL and add redirect URLs
   `http://localhost:3000/**` and `https://*-<your-vercel-team>.vercel.app/**` (for previews).

### 2. Anthropic

Create an API key at console.anthropic.com. Tagging uses Claude Opus 5.5 at about 5p per item.

### 3. Vercel

Import the GitHub repo, then set these in **Settings → Environment Variables** for Production and Preview
(see `.env.example`):

| Variable | Where it comes from |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same page (anon / publishable key) |
| `ANTHROPIC_API_KEY` | Anthropic console (server-only) |
| `ALLOWED_EMAIL` | Your email |

The Supabase–Vercel integration can fill in the two Supabase values for you.

### 4. Phone

Open the site in Safari → Share → **Add to Home Screen**.

## Local development

```bash
cp .env.example .env.local   # fill in values
npm install
npm run dev
```

Tests: `npm test` (unit), `npm run e2e` (Playwright against mock servers; no accounts needed).
