import "server-only";
import palettesCsv from "@/data/palettes.csv";
import profileJson from "@/data/profile.json";
import { applySettings, parsePalettes, parseProfile, SettingsSchema, type Settings } from "./profile";
import type { createClient } from "./supabase/server";

// Parsed once per server instance; both files are bundled at build time.
export const PALETTES = parsePalettes(palettesCsv);
export const BASE_PROFILE = parseProfile(profileJson);

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** My saved switches (empty if none yet). RLS limits the row to the signed-in user. */
export async function loadSettings(supabase: Supabase): Promise<Settings> {
  const { data } = await supabase.from("profile").select("settings").maybeSingle();
  const parsed = SettingsSchema.safeParse(data?.settings ?? {});
  return parsed.success ? parsed.data : {};
}

export async function loadProfile(supabase: Supabase) {
  const settings = await loadSettings(supabase);
  return { settings, profile: applySettings(BASE_PROFILE, settings), palettes: PALETTES };
}
