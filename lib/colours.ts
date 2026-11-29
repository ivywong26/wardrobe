// Main-colour extraction from a background-removed image. Pure functions so they
// can be unit-tested without a browser. Claude does NOT invent hex codes: it
// picks and orders from these measured candidates (see lib/tagging.ts).

export type Rgb = [number, number, number];
export type ColourCandidate = { hex: string; share: number };

export function rgbToHex([r, g, b]: Rgb): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Bad hex: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const HEX_RE = /^#[0-9A-F]{6}$/;

export function normaliseHex(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  return m ? `#${m[1].toUpperCase()}` : null;
}

// sRGB -> CIE Lab (D65), for perceptual distances.
export function rgbToLab([r, g, b]: Rgb): [number, number, number] {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function deltaE(a: Rgb, b: Rgb): number {
  const [l1, a1, b1] = rgbToLab(a);
  const [l2, a2, b2] = rgbToLab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/**
 * Cluster the opaque pixels of an RGBA buffer and return the main colours,
 * largest share first. Deterministic (no randomness) so results are stable.
 */
export function extractColours(
  rgba: Uint8ClampedArray,
  opts: { k?: number; maxSamples?: number; minShare?: number; mergeDeltaE?: number } = {},
): ColourCandidate[] {
  const { k = 6, maxSamples = 6000, minShare = 0.04, mergeDeltaE = 10 } = opts;

  // Sample opaque pixels on a fixed stride.
  const opaque = Math.floor(rgba.length / 4);
  const stride = Math.max(1, Math.floor(opaque / maxSamples));
  const pts: Rgb[] = [];
  for (let i = 0; i < opaque; i += stride) {
    const o = i * 4;
    if (rgba[o + 3] < 200) continue; // skip background and soft edges
    pts.push([rgba[o], rgba[o + 1], rgba[o + 2]]);
  }
  if (pts.length === 0) return [];

  // Deterministic init: spread seeds across points sorted by luminance.
  const sorted = [...pts].sort((p, q) => lum(p) - lum(q));
  const kk = Math.min(k, sorted.length);
  let centres: Rgb[] = Array.from({ length: kk }, (_, i) => [
    ...sorted[Math.floor(((i + 0.5) * sorted.length) / kk)],
  ] as Rgb);

  const assign = new Int32Array(pts.length);
  for (let iter = 0; iter < 12; iter++) {
    for (let p = 0; p < pts.length; p++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < centres.length; c++) {
        const d = dist2(pts[p], centres[c]);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      assign[p] = best;
    }
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (let p = 0; p < pts.length; p++) {
      const s = sums[assign[p]];
      s[0] += pts[p][0];
      s[1] += pts[p][1];
      s[2] += pts[p][2];
      s[3]++;
    }
    centres = sums.map((s, i) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : centres[i]) as Rgb);
  }

  const counts = new Array(centres.length).fill(0);
  for (let p = 0; p < pts.length; p++) counts[assign[p]]++;

  // Merge perceptually near-identical clusters (e.g. light/shadow of one fabric).
  type Cl = { rgb: Rgb; n: number };
  let clusters: Cl[] = centres.map((rgb, i) => ({ rgb, n: counts[i] })).filter((c) => c.n > 0);
  clusters.sort((a, b) => b.n - a.n);
  const merged: Cl[] = [];
  for (const c of clusters) {
    const target = merged.find((m) => deltaE(m.rgb, c.rgb) < mergeDeltaE);
    if (target) {
      const n = target.n + c.n;
      target.rgb = target.rgb.map((v, i) => (v * target.n + c.rgb[i] * c.n) / n) as Rgb;
      target.n = n;
    } else {
      merged.push({ ...c });
    }
  }
  clusters = merged.sort((a, b) => b.n - a.n);

  return clusters
    .map((c) => ({ hex: rgbToHex(c.rgb), share: c.n / pts.length }))
    .filter((c) => c.share >= minShare);
}

function lum([r, g, b]: Rgb) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function dist2(a: Rgb, b: Rgb) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

// Coarse colour families for the grid filter.
export const COLOUR_FAMILIES = [
  "black",
  "white/cream",
  "grey",
  "brown/camel",
  "red",
  "orange/rust",
  "yellow/mustard",
  "green",
  "blue",
  "purple",
  "pink",
] as const;
export type ColourFamily = (typeof COLOUR_FAMILIES)[number];

export function colourFamily(hex: string): ColourFamily {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }

  if (l < 0.16) return "black";
  if (s < 0.12) {
    if (l > 0.85) return "white/cream";
    return l < 0.25 ? "black" : "grey";
  }
  // Warm off-whites (cream, ivory) before anything else.
  if (l > 0.78 && h >= 20 && h < 70 && s < 0.6) return "white/cream";
  if (h < 12 || h >= 345) {
    if (l > 0.65) return "pink";
    return s < 0.35 && l < 0.45 ? "brown/camel" : "red";
  }
  if (h < 36) {
    if (l > 0.7) return "pink"; // peach and coral
    if (s < 0.45 || l < 0.25) return "brown/camel";
    return "orange/rust";
  }
  if (h < 52) return s < 0.5 || l < 0.25 ? "brown/camel" : "yellow/mustard";
  if (h < 170) return "green"; // olive and khaki-greens land here
  if (h < 255) return "blue";
  if (h < 290) return "purple";
  if (h < 335) return l > 0.6 && s > 0.5 ? "pink" : "purple";
  return l > 0.65 ? "pink" : "red";
}
