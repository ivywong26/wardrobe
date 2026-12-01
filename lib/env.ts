// Public Supabase settings. Supabase calls the anon key the "publishable" key in
// newer projects; either variable name works.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const PHOTO_BUCKET = "photos";

/** Server-only: the single email allowed in. Empty means any signed-in user (local dev). */
export function allowedEmail(): string {
  return (process.env.ALLOWED_EMAIL ?? "").trim().toLowerCase();
}

export function isAllowed(email: string | null | undefined): boolean {
  const allowed = allowedEmail();
  if (!allowed) return true;
  return (email ?? "").toLowerCase() === allowed;
}
