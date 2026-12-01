import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { colourFamily, extractColours, normaliseHex, rgbToHex } from "@/lib/colours";

function image(parts: { rgb: [number, number, number]; n: number }[], transparent = 0) {
  const total = parts.reduce((s, p) => s + p.n, 0) + transparent;
  const buf = new Uint8ClampedArray(total * 4);
  let o = 0;
  for (const p of parts)
    for (let i = 0; i < p.n; i++, o += 4) buf.set([...p.rgb, 255], o);
  for (let i = 0; i < transparent; i++, o += 4) buf.set([0, 0, 0, 0], o);
  return buf;
}

describe("extractColours", () => {
  it("returns main colour first and ignores transparent background", () => {
    const px = image(
      [
        { rgb: [197, 156, 110], n: 7000 }, // camel
        { rgb: [32, 102, 108], n: 3000 }, // teal
      ],
      20000,
    );
    const out = extractColours(px);
    expect(out).toHaveLength(2);
    expect(out[0].hex).toBe("#C59C6E");
    expect(out[1].hex).toBe("#20666C");
    expect(out[0].share).toBeCloseTo(0.7, 1);
  });

  it("merges near-identical shades and drops specks", () => {
    const px = image([
      { rgb: [150, 60, 50], n: 5000 },
      { rgb: [154, 62, 52], n: 4800 },
      { rgb: [255, 255, 0], n: 100 }, // 1% speck
    ]);
    const out = extractColours(px);
    expect(out).toHaveLength(1);
    expect(out[0].share).toBeGreaterThan(0.95);
  });

  it("returns nothing for a fully transparent image", () => {
    expect(extractColours(image([], 100))).toEqual([]);
  });
});

describe("hex helpers", () => {
  it("normalises", () => {
    expect(normaliseHex("c59c6e")).toBe("#C59C6E");
    expect(normaliseHex("#zzz")).toBeNull();
    expect(rgbToHex([300, -4, 15.6])).toBe("#FF0010");
  });
});

describe("colourFamily", () => {
  const expected: Record<string, string> = {
    Camel: "brown/camel",
    Cream: "white/cream",
    Ivory: "white/cream",
    "Soft Black": "black",
    "True Black": "black",
    Tomato: "red",
    Oxblood: "red",
    Rust: "orange/rust",
    Mustard: "yellow/mustard",
    Olive: "green",
    "Deep Emerald": "green",
    "Ink Navy": "blue",
    "Warm Rose": "pink",
    "Deep Plum": "purple",
  };
  const rows = readFileSync("data/palettes.csv", "utf8").trim().split("\n").slice(1).map((r) => r.split(","));
  for (const [name, fam] of Object.entries(expected)) {
    it(`${name} -> ${fam}`, () => {
      const row = rows.find((r) => r[2] === name)!;
      expect(colourFamily(row[3])).toBe(fam);
    });
  }
  it("cool lilac is purple, not pink", () => expect(colourFamily("#C8A2C8")).toBe("purple"));
  it("mid grey", () => expect(colourFamily("#808080")).toBe("grey"));
});
