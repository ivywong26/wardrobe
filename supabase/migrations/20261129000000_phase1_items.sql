-- Phase 1: items table + private photo storage.
-- Run in the Supabase SQL editor, or `supabase db push` with the CLI.

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Storage paths inside the private "photos" bucket (not URLs: signed URLs expire)
  photo_path text not null,
  cutout_path text,

  type text not null check (type in ('clothing', 'shoes', 'bag', 'accessory', 'jewellery')),
  category text,
  subcategory text,
  colours text[] not null default '{}'
    check (array_position(colours, null) is null),      -- hex list, main colour first
  pattern text check (pattern in ('solid', 'stripe', 'check', 'floral', 'animal', 'geometric',
    'abstract print', 'polka dot', 'colour block', 'textured', 'other')),
  formality smallint check (formality between 1 and 5),
  warmth smallint check (warmth between 1 and 5),
  rain_ok boolean,
  fabric text,
  brand text,
  shop text check (shop in ('John Lewis', 'M&S', 'Vinted', 'other')),

  -- Clothing fit fields (feed phase 2 fit rules)
  neckline text,
  shoulder text,
  rise text,
  length text,

  -- Shoes
  heel_height_cm numeric(4, 1),
  walkability smallint check (walkability between 1 and 5),

  metal text check (metal in ('gold', 'silver', 'mixed', 'none')),
  status text not null default 'active' check (status in ('active', 'shortlisted', 'discarded')),

  -- Claude's original suggestion, never edited, and which fields I changed.
  ai_tags jsonb,
  corrected_fields text[] not null default '{}'
);

create index if not exists items_user_created_idx on public.items (user_id, created_at desc);

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists items_set_updated_at on public.items;
create trigger items_set_updated_at before update on public.items
  for each row execute function public.set_updated_at();

alter table public.items enable row level security;

drop policy if exists "own items" on public.items;
create policy "own items" on public.items
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Private bucket. Objects live under "<user_id>/..." so the policy can check ownership.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "own photos" on storage.objects;
create policy "own photos" on storage.objects
  for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
