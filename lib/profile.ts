import { z } from "zod";
import { normaliseHex } from "./colours";

// Pure helpers for the "My inputs" data (data/palettes.csv, data/profile.json) and
// the few switches changed in the app (profile.settings). Loading lives in
// lib/profile-data.ts (server only); everything here is testable without I/O.

export const REGISTERS = ["summer", "winter"] as const;
export type Register = (typeof REGISTERS)[number];

export type Swatch = { register: Register; group: string; name: string; hex: string };

/** Parse data/palettes.csv (register,group,name,hex). */
export function parsePalettes(csv: string): Record<Register, Swatch[]> {
  const out: Record<Register, Swatch[]> = { summer: [], winter: [] };
  const lines = csv.trim().split(/\r?\n/);
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const [register, group, name, hex] = line.split(",").map((s) => s.trim());
    const h = normaliseHex(hex ?? "");
    if (!REGISTERS.includes(register as Register) || !h || !name) {
      throw new Error(`palettes.csv: bad row "${line}"`);
    }
    out[register as Register].push({ register: register as Register, group, name, hex: h });
  }
  return out;
}

const TagList = z.array(z.string());
const CheckSchema = z.object({
  kind: z.enum(["prefer", "caution", "inside_leg"]),
  note: z.string(),
  if: z.object({
    type: TagList.optional(),
    category: TagList.optional(),
    neckline: TagList.optional(),
    shoulder: TagList.optional(),
    rise: TagList.optional(),
    length: TagList.optional(),
    pattern: TagList.optional(),
    subcategory_has: TagList.optional(),
  }),
});
export type FitCheck = z.infer<typeof CheckSchema>;

const RegisterSchema = z.object({
  title: z.string(),
  active_months: z.array(z.number().int().min(1).max(12)),
  character: z.string(),
  metals: z.array(z.string()),
  avoid: z.array(z.object({ colour: z.string(), near_face_only: z.boolean().optional() })),
  also_welcome: z.array(z.object({ name: z.string(), hex: z.string() })).default([]),
});

export const ProfileSchema = z.object({
  height_cm: z.number(),
  weight_kg: z.number(),
  build: z.string(),
  proportions: z.array(z.string()),
  inside_leg_cm: z.number().nullable().default(null),
  home_location: z.string(),
  fit_rules: z.array(
    z.object({
      name: z.string(),
      enabled: z.boolean(),
      prefer: z.array(z.string()),
      caution: z.array(z.string()),
      checks: z.array(CheckSchema).default([]),
    }),
  ),
  fixed_jewellery: z.array(z.object({ piece: z.string(), position: z.string(), metal: z.string() })),
  reference_colours: z.record(z.string(), z.string()),
  registers: z.object({ summer: RegisterSchema, winter: RegisterSchema }),
  scoring_notes: z.array(z.string()),
  shops: z.array(z.string()),
});
export type Profile = z.infer<typeof ProfileSchema>;
export type FitRule = Profile["fit_rules"][number];
export type RegisterInfo = Profile["registers"][Register];

/** What the app stores in profile.settings: only what's been changed from profile.json. */
export const SettingsSchema = z.object({
  disabled_rules: z.array(z.string()).optional(),
  enabled_rules: z.array(z.string()).optional(),
  winter_months: z.array(z.number().int().min(1).max(12)).optional(),
  register_override: z.enum(REGISTERS).nullable().optional(),
  inside_leg_cm: z.number().min(40).max(110).nullable().optional(),
});
export type Settings = z.infer<typeof SettingsSchema>;

export function parseProfile(raw: unknown): Profile {
  const p = ProfileSchema.parse(raw);
  for (const r of REGISTERS) {
    for (const a of p.registers[r].avoid) {
      if (!normaliseHex(p.reference_colours[a.colour] ?? "")) {
        throw new Error(`profile.json: avoid colour "${a.colour}" has no hex in reference_colours`);
      }
    }
  }
  return p;
}

/** profile.json with the app's switches applied. */
export function applySettings(profile: Profile, settings: Settings | null | undefined): Profile {
  const s = settings ?? {};
  const off = new Set(s.disabled_rules ?? []);
  const on = new Set(s.enabled_rules ?? []);
  const fit_rules = profile.fit_rules.map((r) => ({
    ...r,
    enabled: on.has(r.name) ? true : off.has(r.name) ? false : r.enabled,
  }));
  let registers = profile.registers;
  if (s.winter_months) {
    const winter = [...new Set(s.winter_months)].sort((a, b) => a - b);
    const summer = MONTHS.filter((m) => !winter.includes(m));
    registers = {
      summer: { ...registers.summer, active_months: summer },
      winter: { ...registers.winter, active_months: winter },
    };
  }
  const inside_leg_cm = s.inside_leg_cm !== undefined ? s.inside_leg_cm : profile.inside_leg_cm;
  return { ...profile, fit_rules, registers, inside_leg_cm };
}

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Month (1–12) in London, where the wardrobe lives. */
export function londonMonth(now: Date): number {
  const m = new Intl.DateTimeFormat("en-GB", { month: "numeric", timeZone: "Europe/London" }).format(now);
  return Number(m);
}

export type ActiveRegister = { register: Register; reason: "month" | "override"; month: number };

export function activeRegister(profile: Profile, settings: Settings | null | undefined, now: Date): ActiveRegister {
  const month = londonMonth(now);
  if (settings?.register_override) return { register: settings.register_override, reason: "override", month };
  const register = profile.registers.winter.active_months.includes(month) ? "winter" : "summer";
  return { register, reason: "month", month };
}

/** Toggle a rule, recording only the difference from profile.json (`base`: its enabled value there). */
export function toggleRule(settings: Settings, name: string, enabled: boolean, base: boolean): Settings {
  const disabled = new Set(settings.disabled_rules ?? []);
  const enabledSet = new Set(settings.enabled_rules ?? []);
  disabled.delete(name);
  enabledSet.delete(name);
  if (enabled !== base) (enabled ? enabledSet : disabled).add(name);
  return { ...settings, disabled_rules: [...disabled], enabled_rules: [...enabledSet] };
}
