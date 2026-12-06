// Controlled vocabulary for item tags. Claude's suggestions are constrained to
// these values, and the edit form offers them as options. Keep in sync with the
// CHECK constraints in supabase/migrations (type, pattern, metal, status, shop).

export const ITEM_TYPES = ["clothing", "shoes", "bag", "accessory", "jewellery"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const CATEGORIES: Record<ItemType, readonly string[]> = {
  clothing: [
    "top",
    "shirt",
    "blouse",
    "t-shirt",
    "knitwear",
    "sweatshirt",
    "dress",
    "jumpsuit",
    "trousers",
    "jeans",
    "shorts",
    "skirt",
    "jacket",
    "coat",
    "blazer",
    "waistcoat",
    "activewear",
    "loungewear",
  ],
  shoes: ["trainers", "boots", "ankle boots", "flats", "loafers", "heels", "sandals", "mules", "wellies"],
  bag: ["tote", "shoulder bag", "crossbody", "clutch", "backpack", "bum bag"],
  accessory: ["scarf", "belt", "hat", "gloves", "sunglasses", "hair accessory", "tights", "other"],
  jewellery: ["necklace", "earrings", "bracelet", "ring", "watch", "brooch"],
};

export const PATTERNS = [
  "solid",
  "stripe",
  "check",
  "floral",
  "animal",
  "geometric",
  "abstract print",
  "polka dot",
  "colour block",
  "textured",
  "other",
] as const;

export const METALS = ["gold", "silver", "mixed", "none"] as const;
export const STATUSES = ["active", "shortlisted", "discarded"] as const;
export const SHOPS = ["John Lewis", "M&S", "Vinted", "other"] as const;

export const NECKLINES = [
  "crew",
  "v-neck",
  "scoop",
  "wrap",
  "boat",
  "square",
  "high neck",
  "roll neck",
  "collared",
  "cowl",
  "halter",
  "off-shoulder",
  "strapless",
] as const;

export const SHOULDERS = [
  "set-in",
  "raglan",
  "dropped",
  "puff",
  "structured/padded",
  "sleeveless",
  "cap",
] as const;

export const RISES = ["low", "mid", "high"] as const;

export const LENGTHS = ["cropped", "waist", "hip", "thigh", "knee", "midi", "ankle", "full"] as const;

// Which optional tag fields apply to each type. The review form only shows these.
export const TYPE_FIELDS: Record<ItemType, readonly string[]> = {
  clothing: ["neckline", "shoulder", "rise", "length"],
  shoes: ["heel_height_cm", "walkability"],
  bag: [],
  accessory: [],
  jewellery: [],
};

// Categories with an inside-leg measurement (manual field, for the height rule).
export const INSIDE_LEG_CATEGORIES = ["trousers", "jeans", "jumpsuit"] as const;
export function hasInsideLeg(category: string | null | undefined): boolean {
  return (INSIDE_LEG_CATEGORIES as readonly string[]).includes(category ?? "");
}

// Derived, not stored (see CLAUDE.md): how close an item sits to the face.
// Phase 2 colour scoring weights by this.
const NEAR_FACE_CATEGORIES = new Set([
  "top",
  "shirt",
  "blouse",
  "t-shirt",
  "knitwear",
  "sweatshirt",
  "dress",
  "jumpsuit",
  "jacket",
  "coat",
  "blazer",
  "scarf",
  "hat",
  "necklace",
  "earrings",
]);

export function isNearFace(category: string | null | undefined): boolean {
  return category ? NEAR_FACE_CATEGORIES.has(category) : false;
}
