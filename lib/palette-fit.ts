import { deltaE2000, normaliseHex } from "./colours";
import type { FitCheck, Profile, Register, RegisterInfo, Swatch } from "./profile";
import { REGISTERS } from "./profile";
import { isNearFace } from "./taxonomy";

// Phase 2: score each item against both palettes, and match it against the fit
// rules. Pure functions over stored tags: no photos, no API calls. Scores are
// worked out on read, so changing a palette, rule or setting never leaves them stale.

export type FitItem = {
  type: string;
  category: string | null;
  subcategory: string | null;
  colours: string[];
  metal: string | null;
  pattern: string | null;
  neckline: string | null;
  shoulder: string | null;
  rise: string | null;
  length: string | null;
  inside_leg_cm?: number | string | null;
};

export type Band = "great" | "fine" | "off";

export type ColourMatch = {
  hex: string;
  weight: number;
  nearest: { name: string; hex: string; group: string };
  distance: number;
  score: number;
  /** Set when the colour reads as something this register avoids. */
  avoid?: string;
};

export type RegisterFit = {
  register: Register;
  score: number | null;
  band: Band | null;
  colours: ColourMatch[];
  notes: string[];
};

export type PaletteFit = Record<Register, RegisterFit> & { yearRound: boolean; faceWeight: number };

// ---- Tuning knobs (algorithm, not facts about me: those live in data/) ----

/** Colour distance (CIEDE2000) → 0–100. Photos shift colour, so this is forgiving. */
const DISTANCE_CURVE: [number, number][] = [
  [0, 100],
  [4, 100],
  [10, 62],
  [16, 30],
  [24, 0],
];
/** Main colour counts most. */
const POSITION_WEIGHTS = [0.6, 0.25, 0.15];
/** An item colour reads as an avoided colour if it's this close to it (and closer than any swatch). */
const AVOID_RADIUS = 10;
const AVOID_CAP = 10;
export const BANDS = { great: 75, fine: 45 } as const;
/** Away from the face, a poor colour matters less: the shortfall below this is scaled by face weight. */
const NEUTRAL = 60;
const METAL_STEP = 4;

export function bandFor(score: number): Band {
  return score >= BANDS.great ? "great" : score >= BANDS.fine ? "fine" : "off";
}

function curve(d: number): number {
  for (let i = 1; i < DISTANCE_CURVE.length; i++) {
    const [d0, s0] = DISTANCE_CURVE[i - 1];
    const [d1, s1] = DISTANCE_CURVE[i];
    if (d <= d1) return s0 + ((d - d0) / (d1 - d0)) * (s1 - s0);
  }
  return 0;
}

/** How much colour matters for this item: 1 near the face, least for shoes. */
export function faceWeight(item: Pick<FitItem, "type" | "category">): number {
  if (isNearFace(item.category)) return 1;
  if (item.type === "clothing") return 0.5;
  if (item.type === "shoes") return 0.25;
  return 0.35;
}

function positionWeights(n: number): number[] {
  const w = POSITION_WEIGHTS.slice(0, Math.min(n, POSITION_WEIGHTS.length));
  const total = w.reduce((s, x) => s + x, 0);
  return Array.from({ length: n }, (_, i) => (i < w.length ? w[i] / total : 0));
}

/** Metal standing in a register: its first metal is "primary", others are welcome, the rest are flagged. */
function metalStanding(metal: string, info: RegisterInfo): "primary" | "welcome" | "flag" {
  const idx = info.metals.findIndex((m) => m.toLowerCase().includes(metal));
  return idx === 0 ? "primary" : idx > 0 ? "welcome" : "flag";
}

export function scoreRegister(
  item: FitItem,
  register: Register,
  swatches: Swatch[],
  profile: Profile,
): RegisterFit {
  const info = profile.registers[register];
  const notes: string[] = [];
  const w = faceWeight(item);
  const metal = item.metal && item.metal !== "none" ? item.metal : null;

  // Metal jewellery is judged on its metal, not on the measured colour of a shiny surface.
  if (item.type === "jewellery" && metal) {
    let score: number;
    if (metal === "mixed") {
      score = 70;
      notes.push("Mixed metals are your baseline");
    } else {
      const s = metalStanding(metal, info);
      score = s === "primary" ? 85 : s === "welcome" ? 75 : 55;
      notes.push(
        s === "flag"
          ? `${cap(metal)} isn't a ${register} metal: a mild flag, not a mismatch`
          : `${cap(metal)} is a ${register} metal`,
      );
    }
    return { register, score, band: bandFor(score), colours: [], notes };
  }

  const colours = item.colours.map((h) => normaliseHex(h)).filter((h): h is string => !!h);
  if (colours.length === 0) return { register, score: null, band: null, colours: [], notes: ["No colours tagged"] };

  const candidates = [
    ...swatches.map((s) => ({ name: s.name, hex: s.hex, group: s.group })),
    ...info.also_welcome.map((s) => ({ name: s.name, hex: normaliseHex(s.hex) ?? s.hex, group: "welcome" })),
  ];
  const weights = positionWeights(colours.length);

  const matches: ColourMatch[] = colours.map((hex, i) => {
    let nearest = candidates[0];
    let distance = Infinity;
    for (const c of candidates) {
      const d = deltaE2000(hex, c.hex);
      if (d < distance) {
        distance = d;
        nearest = c;
      }
    }
    let score = curve(distance);
    let avoid: string | undefined;
    for (const a of info.avoid) {
      if (a.near_face_only && w < 1) continue;
      const ref = normaliseHex(profile.reference_colours[a.colour] ?? "");
      if (!ref) continue;
      const d = deltaE2000(hex, ref);
      if (d < AVOID_RADIUS && d < distance) {
        avoid = a.colour;
        score = Math.min(score, AVOID_CAP);
        break;
      }
    }
    return { hex, weight: weights[i], nearest, distance: round1(distance), score: Math.round(score), avoid };
  });

  let score = matches.reduce((s, m) => s + m.weight * m.score, 0);
  for (const m of matches) {
    if (!m.avoid || m.weight === 0) continue;
    const near = info.avoid.find((a) => a.colour === m.avoid)?.near_face_only;
    notes.push(`Reads as ${m.avoid}, which ${register} avoids${near ? " near the face" : ""}`);
  }
  if (w < 1 && score < NEUTRAL) {
    score = NEUTRAL - (NEUTRAL - score) * w;
    notes.push("Worn away from the face, so colour counts for less");
  }

  if (metal && metal !== "mixed") {
    const s = metalStanding(metal, info);
    if (s === "primary") {
      score += METAL_STEP;
      notes.push(`${cap(metal)} hardware: small boost in ${register}`);
    } else if (s === "flag") {
      score -= METAL_STEP;
      notes.push(`${cap(metal)} hardware: mild flag in ${register}`);
    }
  }

  const final = Math.round(Math.max(0, Math.min(100, score)));
  return { register, score: final, band: bandFor(final), colours: matches, notes };
}

export function paletteFit(item: FitItem, palettes: Record<Register, Swatch[]>, profile: Profile): PaletteFit {
  const summer = scoreRegister(item, "summer", palettes.summer, profile);
  const winter = scoreRegister(item, "winter", palettes.winter, profile);
  const ok = (b: Band | null) => b === "great" || b === "fine";
  return { summer, winter, yearRound: ok(summer.band) && ok(winter.band), faceWeight: faceWeight(item) };
}

// ---- Fit notes from the proportions rules ----

export type FitNote = { kind: "prefer" | "caution" | "info"; rule: string; note: string };

const LIST_KEYS = ["type", "category", "neckline", "shoulder", "rise", "length", "pattern"] as const;

export function checkMatches(item: FitItem, check: FitCheck): boolean {
  const cond = check.if;
  for (const k of LIST_KEYS) {
    const want = cond[k];
    if (!want) continue;
    const have = item[k];
    if (!have || !want.includes(have)) return false;
  }
  if (cond.subcategory_has) {
    const sub = (item.subcategory ?? "").toLowerCase();
    if (!cond.subcategory_has.some((word) => sub.includes(word.toLowerCase()))) return false;
  }
  return true;
}

export function fitNotes(item: FitItem, profile: Profile): FitNote[] {
  const out: FitNote[] = [];
  for (const rule of profile.fit_rules) {
    if (!rule.enabled) continue;
    for (const check of rule.checks) {
      if (!checkMatches(item, check)) continue;
      if (check.kind === "inside_leg") {
        out.push(insideLegNote(item, profile, rule.name));
      } else {
        out.push({ kind: check.kind, rule: rule.name, note: check.note });
      }
    }
  }
  return out;
}

function insideLegNote(item: FitItem, profile: Profile, rule: string): FitNote {
  const theirs = item.inside_leg_cm == null || item.inside_leg_cm === "" ? null : Number(item.inside_leg_cm);
  const mine = profile.inside_leg_cm;
  if (theirs == null) return { kind: "info", rule, note: "Add its inside leg (edit below) to check the length" };
  if (mine == null) return { kind: "info", rule, note: "Add your own inside leg on the Palette page to check the length" };
  const diff = Math.round((theirs - mine) * 10) / 10;
  if (Math.abs(diff) <= 2) return { kind: "prefer", rule, note: `Inside leg ${theirs} cm matches yours (${mine} cm)` };
  return diff > 0
    ? { kind: "caution", rule, note: `Inside leg ${theirs} cm is ${diff} cm longer than yours: may need taking up` }
    : { kind: "caution", rule, note: `Inside leg ${theirs} cm is ${-diff} cm shorter than yours: will sit above the ankle` };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const round1 = (n: number) => Math.round(n * 10) / 10;

export { REGISTERS };
