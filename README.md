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
   Then do the same with
   [`supabase/migrations/20261129000100_items_grants.sql`](supabase/migrations/20261129000100_items_grants.sql)
   (lets signed-in users use the table; without it you'll see "permission denied for table items").
   For phase 2, do the same with
   [`supabase/migrations/20261206000000_phase2_palette_fit.sql`](supabase/migrations/20261206000000_phase2_palette_fit.sql)
   (adds the inside-leg and gut-check columns and the `profile` table for your switches). Run it **before**
   opening the phase 2 preview, or pages will fail with "column … does not exist".
3. **Authentication → Users → Add user → Create new user**: your email and a password, with
   **Auto Confirm User** ticked. This is how you'll sign in (save it to your iPhone's passwords).
4. **Authentication → Sign In / Providers**: keep **Email** enabled, and turn **off** "Allow new users to sign up".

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
