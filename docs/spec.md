# Wardrobe App: One-Page Spec

Nov 29, 2026 · @Ivy

## TL;DR

A private, phone-first web app that turns photos of my clothes and my colour analysis into structured data, then uses it to suggest outfits, flag discards, spot gaps and (later) vet purchases. The hard part is the data, not the AI: every item must be tagged reliably at upload, and I need to log what I actually wear. Without wear data, discard advice is guesswork.

**Problem.** I own clothes I don't wear, buy things that duplicate what I have or sit outside my palette, and decide outfits from memory. My colour analysis (warm/golden undertone, high contrast) is useful in a shop, but it isn't linked to what's in my wardrobe.

## Goals, non-goals, success

**Goals**

- Able to easily upload and tag my existing wardrobe
- Digitise my whole wardrobe in under 2 hours of total effort
- Get a usable outfit suggestion in under 10 seconds, on my phone
- Produce a discard shortlist and a gaps list I trust enough to act on

**Non-goals (for now)**

- Native iOS/Android app: a web app saved to my home screen is enough
- Multiple users, sharing or social features
- Automated shopping feeds or scraping retailer sites
- Virtual try-on or putting clothes on a model

**Success after 3 months**

- Every item uploaded and tagged; colour corrections needed on fewer than 1 in 5
- Wear logged on at least 4 days a week
- At least 10 items discarded or sold off the back of the shortlist
- At least one purchase skipped because the app flagged it as a duplicate or off-palette

## My inputs

The app runs on four things about me: two seasonal palettes, my proportions, the jewellery I always wear, and the shops I buy from. All four are stored as editable data, never written into the code.

**Palettes: two registers, 27 colours each**

| Register | When | Character | Black and white | Metals |
| --- | --- | --- | --- | --- |
| Summer: "A Sunlit Taxonomy" | Apr–Oct (assumed; editable) | Warm yellow undertone, light-medium depth, golden beige | Avoid optic white near the face and jet black; use cream, ivory, soft black | Gold |
| Winter: "The Deeper Register" | Nov–Mar (assumed; editable) | Same warmth, deeper and more saturated, high contrast | True black and optic white welcome | Gold, plus oxidised silver |

The two palettes disagree on black and white. So palette fit is scored against the *active* register, and an item gets a "year-round" tag when it fits both (camel, cream, soft black, rust, mustard, olive, teal, emerald all do). Avoid in both: icy bubble-gum pink and cool lilac.

```csv
register,group,name,hex
summer,neutral,Camel,#C59C6E
summer,neutral,Caramel,#A4754A
summer,neutral,Sand,#D4B88E
summer,neutral,Stone,#B8A78A
summer,neutral,Cream,#F1E6CF
summer,neutral,Ivory,#E6D8BE
summer,neutral,Soft Black,#3A3430
summer,neutral,Chocolate,#69553C
summer,reds,Tomato,#C44430
summer,reds,Brick,#963C32
summer,reds,Terracotta,#B25840
summer,reds,Rust,#9A4C2E
summer,reds,Burnt Orange,#C2662C
summer,golds,Mustard,#CC9A2C
summer,golds,Ochre,#B88228
summer,golds,Golden Yellow,#E2B242
summer,golds,Coral,#E88464
summer,golds,Peach,#F0AE8C
summer,greens-blues,Olive,#767444
summer,greens-blues,Moss,#606844
summer,greens-blues,Khaki,#8C8258
summer,greens-blues,Teal,#20666C
summer,greens-blues,Warm Navy,#26444E
summer,greens-blues,Deep Emerald,#145846
summer,pinks-berries,Warm Rose,#D4847C
summer,pinks-berries,Coral Pink,#E49A8E
summer,pinks-berries,Muted Berry,#8E4452
winter,neutral,Deep Camel,#A37648
winter,neutral,Cognac,#784E30
winter,neutral,Warm Sand,#C4A278
winter,neutral,Taupe,#8C7452
winter,neutral,Cream,#EEE2C8
winter,neutral,Espresso,#483224
winter,neutral,True Black,#141212
winter,neutral,Soft Black,#322E2C
winter,reds,Deep Tomato,#9E2A22
winter,reds,Oxblood,#6C1E1A
winter,reds,Deep Brick,#8E3828
winter,reds,True Rust,#843C24
winter,reds,Burnt Sienna,#A84E20
winter,golds,True Mustard,#BA841C
winter,golds,Deep Ochre,#98681C
winter,golds,Old Gold,#CC9428
winter,golds,Copper,#B85C38
winter,golds,Sienna,#A44A2E
winter,greens-blues,Deep Olive,#4E542A
winter,greens-blues,Forest,#36482C
winter,greens-blues,Bottle Green,#263C2C
winter,greens-blues,Deep Teal,#124A4E
winter,greens-blues,Ink Navy,#162C3C
winter,greens-blues,Pine Emerald,#0E4436
winter,berries-plums,Garnet,#962E3E
winter,berries-plums,Wine Berry,#742638
winter,berries-plums,Deep Plum,#4E243A
```

**Proportions**

163 cm, 55 kg, slim and athletic. Wide shoulders, flatter chest, longer torso. These become starting fit rules the app applies to outfits and purchases. I can edit or switch off any of them:

- **Wide shoulders.** Favour V, scoop and wrap necklines, and raglan or dropped shoulders. Be careful with boat necks, puff sleeves and shoulder pads. Add volume or detail below the waist (wide-leg, A-line, pleats) to balance.
- **Longer torso.** Favour high-rise bottoms, tucks and half-tucks, belts at the natural waist, and cropped or waist-length jackets. Mark long, untucked tunics over low-rise bottoms as a weaker pairing.
- **Flatter chest, slim build.** High necks, texture, layering and structured tailoring all work. Clingy cuts are fine, but don't let them stack up at the shoulders.
- **Height.** 163 cm sits at the edge of petite. Record inside-leg length on trousers so the app can flag lengths (M&S and John Lewis both carry petite and short ranges).

**Jewellery I always wear**

These stay on, so the app treats them as part of every outfit rather than items to choose:

| Piece | Where | Metal or colour |
| --- | --- | --- |
| 3 thin bracelets | Right wrist | Gold |
| Fitbit | Left wrist | Black |
| Diamond studs | Earlobes | Diamond (neutral) |
| 2 thin hoops | Left helix | Silver |
| Thin ball stud | Tragus | Silver |

What this means for the app:

- **Mixed metals are my baseline.** The summer palette names gold only, but small silver in my ears is a fixed fact, not a mismatch. The app never scores an outfit down for it.
- **Metal hardware is a soft signal.** Gold buckles, zips and chains get a small boost in summer. Silver hardware is neutral in winter, which welcomes oxidised silver, and only a mild flag in summer.
- **Black near the wrist is fine.** The summer "avoid jet black" rule is about the face, so the Fitbit is ignored, as are black shoes and bags. Colour scoring weights items by how close they sit to the face: tops, scarves and necklaces count most; shoes count least.
- **Watch the wrists.** The Fitbit and bracelets argue for cuffs that clear the wrist, or sleeves that push up. The app can note bulky or very tight cuffs as a minor fit caution.

**Shops**

John Lewis, Marks & Spencer and Vinted. None of them offers a public product API for this, and scraping breaks their terms. So phase 5 starts with pasting a product or listing link (Vinted links included) and checking it against my palette, proportions and gaps. Automatic suggestions only come in if an official feed turns up.

## MVP scope by phase

Each phase must be usable on its own before the next one starts. Phases 1 to 3 are the MVP.

| Phase | What I can do | Done when |
| --- | --- | --- |
| 1. Upload and tag | Photograph or upload an existing photo of an item; the app removes the background, suggests tags (category, colours, pattern, formality, season, fabric) and I confirm or correct them. Clothes, shoes, bags and accessories all go in from day one, each with tags for their type. Browse a grid filtered by type, category and colour. | 20 real items in (including at least 2 pairs of shoes and a bag), tags accurate after one round of corrections |
| 2. Palette fit | Load both palettes and my proportions profile (see My inputs). Each item gets a colour fit score for each register (great, fine or off), a year-round tag, and fit notes from the proportions rules. | Scores match my gut on 8 of 10 items I check |
| 3. Outfits and wear log | Ask for an outfit for an occasion. The app pulls today's SW19 forecast (temperature, rain, wind) and picks clothes, shoes and an optional bag or accessory from the active palette and my fit rules. Shoes are picked for rain and how much walking the day involves. I can swap pieces and tap "wore this today". | I use it on 3 mornings in one week without opening my laptop |
| 4. Insights | Discard shortlist (off-palette, unworn for 6+ months, duplicates). Gaps report (missing categories or colours that would unlock more outfits). | I act on at least 3 suggestions |
| 5. Shopping check | Paste a John Lewis, M&S or Vinted link, or a photo. The app says whether it fits my palette and proportions, what it pairs with, what it duplicates and which gap it fills. Automatic suggestions only if an official feed exists. | It changes one buying decision |

## Data model

Six tables. Tags are stored as structured fields, not free text, so every later feature is a query plus some reasoning.

| Table | Key fields | Notes |
| --- | --- | --- |
| items | id, photo\_url, type (clothing / shoes / bag / accessory / jewellery), category, subcategory, colours (hex list, main colour first), pattern, formality (1–5), warmth (1–5), rain\_ok, neckline, sleeve/shoulder type, rise, length, inside\_leg\_cm, heel\_height\_cm, walkability (1–5), metal (gold / silver / mixed / none), near\_face (yes / no), fabric, brand, shop, bought\_on, price\_gbp, status (active / shortlisted / discarded) | Tags are AI-suggested and confirmed by me; a flag shows which fields I corrected. Neckline, shoulder type and rise feed the fit rules |
| palettes | register (summer / winter), active\_months, swatches (name, group, hex), avoid list, metals | Two rows, loaded from the CSV in My inputs |
| profile | height\_cm, weight\_kg, build, proportions, fit\_rules (each rule: name, prefer, caution, enabled), fixed\_jewellery (piece, position, metal), home\_location (SW19) | One row; every rule can be switched off |
| item\_scores | item\_id, fit\_summer, fit\_winter (0–100), year\_round, fit\_notes | Worked out again whenever a palette or rule changes |
| outfits | id, item\_ids, occasion, weather\_snapshot, register, created\_by (me / app), rating | Keeps the weather it was chosen for, so the app learns what I actually wear in the rain |
| wear\_log | date, item\_ids or outfit\_id, occasion, temp\_c | One tap per day; this powers discards |

Shop (John Lewis, M&S, Vinted, other) sits on items.shop for now and becomes its own table in phase 5.

## Tech stack and build approach

I'm going for boring, free-tier tools that Claude Code knows well, built in Claude Code cloud sessions so I can carry on from my phone.

| Layer | Choice | Why |
| --- | --- | --- |
| App | Next.js, mobile-first, set up as a PWA | One codebase; can be saved to my home screen like an app |
| Hosting | Vercel | Free; every branch gets a preview URL I can test on my phone |
| Data, auth, photos | Supabase (Postgres + Storage + login) | Free tier; photos stay private behind my login |
| Tagging and reasoning | Claude API (vision) | Tags each item once at upload; outfits and insights work from the stored data |
| Background removal | An open-source library or a hosted API (decide in phase 1) | Cleaner grid; better colour reading |
| Code and building | GitHub repo + Claude Code on the web and mobile | Sessions run in the cloud, so the laptop is optional |

**Weather.** Use a free forecast API that needs no key (Open-Meteo is the usual choice; confirm in phase 3). Fetch once each morning for SW19 and cache it. Item warmth (1–5) and rain\_ok decide what is eligible on a given day.

**How I'll work.** Keep a project instructions file (CLAUDE.md) in the repo holding this spec, so every session starts with the same context. One branch per phase. I check the Vercel preview on my phone before merging anything to live.

## Risks, open questions, first prompt

**Risks**

- **Colour accuracy.** Indoor phone photos shift colours. Fix: take photos in daylight against a plain background, and always confirm the main colour.
- **Upload fatigue.** About 60 items is one or two evenings of photos, which is manageable. Fix: batch upload and allow existing photos, so the first pass happens in one sitting.
- **Wear-log drop-off.** Without it, phase 4 is weak. Fix: make logging one tap from the home screen; outfit suggestions log automatically when I accept one.
- **API cost creep.** Tagging should be pennies per item. Fix: tag each item once, store the result, and never send photos again just to reason about them.

**Open questions**

- [x] Colour analysis format: two plates of 27 hex swatches each (summer and winter), now in My inputs
- [x] Wardrobe size: about 60 items
- [x] Shops: John Lewis, M&S, Vinted
- [x] Weather-aware outfits from phase 3
- [ ] Which months does each register cover? I've assumed winter Nov–Mar, summer Apr–Oct
- [ ] Does the winter register reflect the season, or how I look in winter (hair, tan)? This decides whether a calendar switch is enough
- [ ] Are the fit rules in My inputs right for how I like to dress, or too prescriptive?

**First Claude Code prompt**

```markdown
Read docs/spec.md. Set up a Next.js + Supabase app deployed to Vercel, mobile-first and installable as a PWA, behind Supabase login (single user: me). Build phase 1 only: upload a photo, remove the background, call the Claude API to suggest tags matching the items schema, let me confirm or edit them, and show a filterable grid. Save the palette CSV from the spec as data/palettes.csv and the proportions profile as data/profile.json, ready for phase 2. Create CLAUDE.md summarising the spec and conventions. Ask me before adding paid services.
```
