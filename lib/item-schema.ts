import { z } from "zod";
import {
  CATEGORIES,
  ITEM_TYPES,
  LENGTHS,
  METALS,
  NECKLINES,
  PATTERNS,
  RISES,
  SHOPS,
  SHOULDERS,
  STATUSES,
} from "./taxonomy";
import { normaliseHex } from "./colours";

const ALL_CATEGORIES = [...new Set(Object.values(CATEGORIES).flat())] as [string, ...string[]];

// What Claude returns. Kept to plain types/enums so it works as a structured
// output schema; ranges are enforced afterwards by `cleanTags`.
export const AiTagsSchema = z.object({
  type: z.enum(ITEM_TYPES),
  category: z.enum(ALL_CATEGORIES),
  subcategory: z.string().nullable().describe("Short free text, e.g. 'cardigan', 'chelsea boot'"),
  colours: z
    .array(z.string())
    .describe("Hex codes for the item's colours, main colour first, chosen from the measured candidates"),
  colour_names: z.array(z.string()).describe("Plain names for each colour in `colours`, same order"),
  pattern: z.enum(PATTERNS),
  formality: z.number().int().describe("1 = loungewear/gym, 3 = smart casual, 5 = black tie"),
  warmth: z.number().int().describe("1 = very light summer, 3 = mid-layer, 5 = heavy winter coat"),
  rain_ok: z.boolean().describe("Would this survive being worn in rain?"),
  fabric: z.string().nullable(),
  brand: z.string().nullable().describe("Only if a label or logo is clearly visible"),
  neckline: z.enum(NECKLINES).nullable(),
  shoulder: z.enum(SHOULDERS).nullable(),
  rise: z.enum(RISES).nullable(),
  length: z.enum(LENGTHS).nullable(),
  heel_height_cm: z.number().nullable(),
  walkability: z.number().int().nullable().describe("Shoes only: 1 = barely walkable, 5 = all-day walking"),
  metal: z.enum(METALS).describe("Visible metal hardware or metal of jewellery; 'none' if no metal"),
});
export type AiTags = z.infer<typeof AiTagsSchema>;

const clamp15 = (n: number | null | undefined) =>
  n == null || Number.isNaN(n) ? null : Math.min(5, Math.max(1, Math.round(n)));

/** Enforce ranges, type-specific nulls and valid hex after the model replies. */
export function cleanTags(t: AiTags, candidates: string[] = []): AiTags {
  let colours = t.colours.map(normaliseHex).filter((h): h is string => !!h);
  colours = [...new Set(colours)];
  if (colours.length === 0 && candidates.length) colours = [candidates[0]];
  const isClothing = t.type === "clothing";
  const isShoes = t.type === "shoes";
  return {
    ...t,
    category: CATEGORIES[t.type].includes(t.category) ? t.category : CATEGORIES[t.type][0],
    colours,
    colour_names: t.colour_names.slice(0, colours.length),
    formality: clamp15(t.formality) ?? 3,
    warmth: clamp15(t.warmth) ?? 3,
    neckline: isClothing ? t.neckline : null,
    shoulder: isClothing ? t.shoulder : null,
    rise: isClothing ? t.rise : null,
    length: isClothing ? t.length : null,
    heel_height_cm: isShoes && t.heel_height_cm != null ? Math.max(0, Math.round(t.heel_height_cm * 2) / 2) : null,
    walkability: isShoes ? clamp15(t.walkability) : null,
  };
}

// What gets saved to the items table (the editable, confirmed values).
export const ItemInputSchema = z.object({
  photo_path: z.string().min(1),
  cutout_path: z.string().nullable(),
  type: z.enum(ITEM_TYPES),
  category: z.string().nullable(),
  subcategory: z.string().nullable(),
  colours: z.array(z.string().regex(/^#[0-9A-F]{6}$/)),
  pattern: z.enum(PATTERNS).nullable(),
  formality: z.number().int().min(1).max(5).nullable(),
  warmth: z.number().int().min(1).max(5).nullable(),
  rain_ok: z.boolean().nullable(),
  fabric: z.string().nullable(),
  brand: z.string().nullable(),
  shop: z.enum(SHOPS).nullable(),
  neckline: z.string().nullable(),
  shoulder: z.string().nullable(),
  rise: z.string().nullable(),
  length: z.string().nullable(),
  heel_height_cm: z.number().min(0).max(30).nullable(),
  walkability: z.number().int().min(1).max(5).nullable(),
  metal: z.enum(METALS).nullable(),
  /** Manual (not tagged by Claude): trousers' inside leg, for the height rule. */
  inside_leg_cm: z.number().min(40).max(110).nullable().default(null),
  status: z.enum(STATUSES).default("active"),
});
export type ItemInput = z.infer<typeof ItemInputSchema>;

export type Item = ItemInput & {
  id: string;
  created_at: string;
  updated_at: string;
  ai_tags: AiTags | null;
  corrected_fields: string[];
  palette_check: PaletteCheck | null;
};

export const PALETTE_CHECKS = ["agree", "too_generous", "too_harsh"] as const;
export type PaletteCheck = (typeof PALETTE_CHECKS)[number];

// Fields compared against the AI suggestion to fill `corrected_fields`.
export const TAG_FIELDS = [
  "type",
  "category",
  "subcategory",
  "colours",
  "pattern",
  "formality",
  "warmth",
  "rain_ok",
  "fabric",
  "brand",
  "neckline",
  "shoulder",
  "rise",
  "length",
  "heel_height_cm",
  "walkability",
  "metal",
] as const satisfies readonly (keyof AiTags & keyof ItemInput)[];

const norm = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() || null : (v ?? null));

/** Which tag fields differ from Claude's suggestion. Colours compare main colour + set. */
export function diffCorrections(ai: AiTags | null, final: ItemInput): string[] {
  if (!ai) return [];
  return TAG_FIELDS.filter((f) => {
    if (f === "colours") {
      const a = ai.colours;
      const b = final.colours;
      return a[0] !== b[0] || a.length !== b.length || a.some((h) => !b.includes(h));
    }
    return norm(ai[f]) !== norm(final[f]);
  });
}

/** Turn a cleaned AI suggestion into form defaults. */
export function tagsToInput(t: AiTags, photo_path: string, cutout_path: string | null): ItemInput {
  return {
    photo_path,
    cutout_path,
    type: t.type,
    category: t.category,
    subcategory: t.subcategory,
    colours: t.colours,
    pattern: t.pattern,
    formality: t.formality,
    warmth: t.warmth,
    rain_ok: t.rain_ok,
    fabric: t.fabric,
    brand: t.brand,
    shop: null,
    neckline: t.neckline,
    shoulder: t.shoulder,
    rise: t.rise,
    length: t.length,
    heel_height_cm: t.heel_height_cm,
    walkability: t.walkability,
    metal: t.metal,
    inside_leg_cm: null,
    status: "active",
  };
}
