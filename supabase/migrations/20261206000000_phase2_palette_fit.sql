-- Phase 2: palette fit.
-- Scores are worked out on read from data/palettes.csv + data/profile.json, so there is
-- no item_scores table to go stale. This adds only what I type or switch in the app.

-- Manual field (spec data model): inside leg of trousers, for the height rule.
alter table public.items
  add column if not exists inside_leg_cm numeric(4,1) check (inside_leg_cm between 40 and 110);

-- My gut check on an item's palette scores, to measure "matches my gut on 8 of 10".
alter table public.items
  add column if not exists palette_check text check (palette_check in ('agree', 'too_generous', 'too_harsh'));

-- One row per user: only the switches changed in the app (rules on/off, register
-- months, manual register, my inside leg). data/profile.json holds the defaults.
create table if not exists public.profile (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists profile_set_updated_at on public.profile;
create trigger profile_set_updated_at
  before update on public.profile
  for each row execute function public.set_updated_at();

alter table public.profile enable row level security;

drop policy if exists "own profile" on public.profile;
create policy "own profile" on public.profile
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update on table public.profile to authenticated;
