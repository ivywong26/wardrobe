@AGENTS.md

# Wardrobe app: project instructions

Read `docs/spec.md` for the full spec. This file is the short version plus the conventions to follow.

## What this is

A private, single-user, phone-first web app (PWA). It turns photos of my clothes plus my colour analysis into
structured data, then (later) suggests outfits, flags discards, spots gaps and vets purchases. **The hard part is
the data**: every item must be tagged reliably at upload, and wear must be logged.

Phases (each must be usable before the next starts; 1–3 are the MVP):

1. **Upload and tag** (built): photo → background removed → Claude suggests tags → I confirm/correct → filterable grid.
2. **Palette fit** (built): score each item per register (great/fine/off), year-round tag, fit notes from the
   proportions rules, a "matches my gut?" check per item, and a Palette page with rule and register switches.
3. Outfits and wear log: SW19 weather (Open-Meteo), outfit picks, swaps, one-tap "wore this today".
   Show each outfit as a flat-lay of the items' cut-outs arranged together (top, bottom, shoes, bag), not a list.
4. Insights: discard shortlist, gaps report.
5. Shopping check: paste a John Lewis / M&S / Vinted link or photo.

Non-goals for now: native apps, multiple users, social, scraping retailer sites, virtual try-on.

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind 4) with `cacheComponents` on. **This Next.js differs from older
  versions**: middleware is `proxy.ts`; request-time data (cookies, Supabase) must sit inside `<Suspense>` and
  call `await connection()` first. Check `node_modules/next/dist/docs/` before using an unfamiliar API.
- Supabase: Postgres + private Storage bucket `photos` + email/password login. Row-level security on everything.
- Claude API via `@anthropic-ai/sdk`, server-side only (`lib/tagging.ts`), model `claude-opus-5-5`, effort `low`,
  structured output validated with Zod.
- Background removal: `@imgly/background-removal` **in the browser** (free; AGPL, fine for a private app). The
  model downloads from imgly's CDN on first use and is cached by the browser.
- Vercel hosting; every branch gets a preview URL.

## Data and inputs

- `data/palettes.csv`: both 27-colour palettes (register, group, name, hex). Verbatim from the spec.
- `data/profile.json`: proportions, fit rules (each can be disabled), fixed jewellery, register metadata
  (active months, avoid lists as `reference_colours`, metals, `also_welcome`), scoring notes, and structured
  `checks` per fit rule (tag values the rule matches). **Never hard-code these in app code.** Both files are
  bundled at build time (`lib/profile-data.ts`; `*.csv` imports as text via `next.config.ts`).
- `profile` table (one row, `settings` jsonb): only what I switch in the app (rules on/off, winter months,
  manual register, my inside leg), applied over `profile.json` by `applySettings` (`lib/profile.ts`).
- `supabase/migrations/`: SQL, applied in order. Add tables in the phase that needs them (`outfits`, `wear_log`).
- Tags are structured fields, never free text blobs. Controlled vocab lives in `lib/taxonomy.ts` and must match
  the CHECK constraints in the migrations.
- `items.ai_tags` stores Claude's original suggestion unchanged; `items.corrected_fields` lists the fields I
  changed (computed server-side by `diffCorrections`). This measures the "<1 in 5 colour corrections" goal.
- Photos are stored by **path** (`<user_id>/<uuid>.jpg`, `-cutout.png`), never by URL; display uses short-lived
  signed URLs (`lib/items.ts`).

## Decisions made (don't re-litigate without asking)

- **Palette scores are computed on read** (`lib/palette-fit.ts`, pure): no `item_scores` or `palettes` table, so
  scores can't go stale. CIEDE2000 distance to the nearest swatch, main colour weighted most; avoid colours
  capped; away-from-face items softened (shoes least); metal hardware ±4; metal jewellery judged on its metal.
  Year-round = fine or better in both registers. Tuning knobs are constants at the top of that file.
- `items.palette_check` (agree / too_generous / too_harsh) measures the phase 2 "8 of 10" goal; the Palette page
  shows the tally. Use "too generous/harsh" answers to tune the knobs.
- `items.inside_leg_cm` is manual (never tagged by Claude), shown for trousers, jeans and jumpsuits.

- **Colours are measured, not guessed**: `lib/colours.ts` clusters the cut-out's pixels; Claude only picks and
  orders from those candidates and names them.
- **No `season` tag**: use `warmth` (1–5) + `rain_ok`. "Year-round" is derived from palettes in phase 2.
- **`near_face` is derived** from category (`isNearFace` in `lib/taxonomy.ts`), not stored.
- Photo-derivable fields needed later (neckline, shoulder, rise, length, warmth, rain_ok, walkability, metal) are
  tagged now so photos never need re-sending. Manual fields (inside leg, price, bought on) come later.
- `items.shop` (where bought) is kept in the schema but **hidden in the UI** until phase 4/5 needs it.
- Tag each item **once**; later phases reason over stored data and never resend photos to Claude.
- Login is **email + password** (user created in the Supabase dashboard). Not magic links: on iPhone a link opens
  Safari, whose cookies are separate from the home-screen app, and email templates need custom SMTP to edit.

## Conventions

- Ask before adding any paid service or new external API.
- One branch per phase (`phase-1-upload-tag`, …). Open a PR; never push to `main`. Check the Vercel preview on
  a phone before merging.
- Secrets only in env vars (see `.env.example`); `ANTHROPIC_API_KEY` is server-only.
- All writes go through route handlers in `app/api/` that re-check auth (`getUser()`); `proxy.ts` is only an
  optimistic redirect. Single user is enforced by Supabase sign-ups being off **and** `ALLOWED_EMAIL`.
- Mobile first: design at iPhone width; tap targets ≥ 40px; no hover-only UI.
- British English in the UI (colour, grey, trousers).
- Keep functions that can be pure (colour maths, tag cleaning, filters) out of components and unit-test them.

## Commands

- `npm run dev`: local dev (needs `.env.local`).
- `npm test`: Vitest unit tests (`tests/`).
- `npm run e2e`: Playwright against local mock Supabase/Anthropic servers (`e2e/mock-server.ts`); needs no
  accounts or network. Background removal can't be exercised there (model CDN), so check it on the preview.
- `npm run typecheck`, `npm run lint`, `npm run build`.

## Open questions from the spec

- Which months does each register cover? Assumed winter Nov–Mar, summer Apr–Oct (in `profile.json`).
- Does the winter register track the season or how I look in winter? Decides whether a calendar switch is enough.
- Are the fit rules right, or too prescriptive?
