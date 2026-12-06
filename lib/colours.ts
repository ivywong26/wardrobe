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

export type Lab = [number, number, number];

/**
 * CIEDE2000 colour difference (Sharma et al. 2005). About 1 = just noticeable;
 * under ~5 reads as "the same colour" on fabric; over ~15 is a different colour.
 */
export function deltaE2000Lab([L1, a1, b1]: Lab, [L2, a2, b2]: Lab): number {
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar7 = ((C1 + C2) / 2) ** 7;
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const hue = (b: number, a: number) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const h1p = hue(b1, a1p);
  const h2p = hue(b2, a2p);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);

  const Lbp = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hbp += h1p + h2p < 360 ? 360 : -360;
    hbp /= 2;
  }
  const T =
    1 -
    0.17 * Math.cos((hbp - 30) * rad) +
    0.24 * Math.cos(2 * hbp * rad) +
    0.32 * Math.cos((3 * hbp + 6) * rad) -
    0.2 * Math.cos((4 * hbp - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const Cbp7 = Cbp ** 7;
  const RC = 2 * Math.sqrt(Cbp7 / (Cbp7 + 25 ** 7));
  const SL = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const SC = 1 + 0.045 * Cbp;
  const SH = 1 + 0.015 * Cbp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;
  return Math.sqrt(
    (dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH),
  );
}

export function deltaE2000(a: string | Rgb, b: string | Rgb): number {
  const lab = (c: string | Rgb) => rgbToLab(typeof c === "string" ? hexToRgb(c) : c);
  return deltaE2000Lab(lab(a), lab(b));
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
