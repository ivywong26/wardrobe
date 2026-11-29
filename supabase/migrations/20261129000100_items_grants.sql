-- Newer Supabase projects don't auto-grant table privileges to API roles, so
-- signed-in users got "permission denied for table items". RLS ("own items")
-- still limits each user to their own rows; anon gets no access at all.
grant select, insert, update, delete on table public.items to authenticated;
