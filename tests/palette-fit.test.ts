import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { faceWeight, fitNotes, paletteFit, type FitItem } from "@/lib/palette-fit";
import { applySettings, parsePalettes, parseProfile } from "@/lib/profile";

const palettes = parsePalettes(readFileSync("data/palettes.csv", "utf8"));
const profile = parseProfile(JSON.parse(readFileSync("data/profile.json", "utf8")));

const item = (over: Partial<FitItem> = {}): FitItem => ({
  type: "clothing",
  category: "top",
  subcategory: null,
  colours: ["#C59C6E"],
  metal: "none",
  pattern: "solid",
  neckline: null,
  shoulder: null,
  rise: null,
  length: null,
  ...over,
});
const fit = (over: Partial<FitItem>) => paletteFit(item(over), palettes, profile);

describe("palette fit", () => {
  it("scores every swatch great in its own register", () => {
    for (const r of ["summer", "winter"] as const) {
      for (const s of palettes[r]) expect(fit({ colours: [s.hex] })[r].band, `${r} ${s.name}`).toBe("great");
    }
  });

  it("marks the spec's year-round colours year-round", () => {
    // Spec: camel, cream, soft black, rust, mustard, olive, teal, emerald fit both.
    for (const name of ["Camel", "Cream", "Soft Black", "Rust", "Mustard", "Olive", "Teal", "Deep Emerald"]) {
      const s = palettes.summer.find((x) => x.name === name)!;
      expect(fit({ colours: [s.hex] }).yearRound, name).toBe(true);
    }
  });

  it("avoids icy pink and cool lilac in both registers", () => {
    for (const hex of ["#F5B3D0", "#BBA6D9"]) {
      const f = fit({ colours: [hex] });
      expect(f.summer.band).toBe("off");
      expect(f.winter.band).toBe("off");
      expect(f.summer.colours[0].avoid).toBeTruthy();
    }
  });

  it("optic white and jet black: off near the face in summer, welcome in winter", () => {
    for (const hex of ["#FFFFFF", "#F0F0EE", "#111111"]) {
      const f = fit({ colours: [hex] });
      expect(f.summer.band, hex).toBe("off");
      expect(f.winter.band, hex).toBe("great");
      expect(f.yearRound).toBe(false);
    }
  });

  it("ignores the summer black rule for shoes and bags", () => {
    const shoes = fit({ type: "shoes", category: "boots", colours: ["#111111"] });
    const bag = fit({ type: "bag", category: "tote", colours: ["#111111"] });
    expect(shoes.summer.colours[0].avoid).toBeUndefined();
    expect(shoes.summer.band).toBe("fine");
    expect(bag.summer.band).toBe("fine");
    expect(shoes.winter.band).toBe("great");
  });

  it("weights items by closeness to the face", () => {
    expect(faceWeight({ type: "clothing", category: "blouse" })).toBe(1);
    expect(faceWeight({ type: "clothing", category: "jeans" })).toBeLessThan(1);
    expect(faceWeight({ type: "shoes", category: "boots" })).toBeLessThan(faceWeight({ type: "clothing", category: "jeans" }));
    // Same off colour: softer on trousers than on a top.
    const grey = "#8A8A8A";
    expect(fit({ category: "trousers", colours: [grey] }).summer.score!).toBeGreaterThan(fit({ colours: [grey] }).summer.score!);
  });

  it("weights the main colour most", () => {
    const camelMain = fit({ colours: ["#C59C6E", "#BBA6D9"] }).summer.score!;
    const lilacMain = fit({ colours: ["#BBA6D9", "#C59C6E"] }).summer.score!;
    expect(camelMain).toBeGreaterThan(lilacMain);
    expect(bandOf(camelMain)).not.toBe("off");
  });

  it("gold hardware gets a small summer boost; silver a mild summer flag, neutral in winter", () => {
    const tan = "#B08A5E"; // between swatches, so there's room to move
    const none = fit({ colours: [tan] });
    const gold = fit({ colours: [tan], metal: "gold" });
    const silver = fit({ colours: [tan], metal: "silver" });
    expect(gold.summer.score!).toBeGreaterThan(none.summer.score!);
    expect(silver.summer.score!).toBeLessThan(none.summer.score!);
    expect(silver.winter.score).toBe(none.winter.score);
  });

  it("judges metal jewellery on its metal; mixed metals never marked down", () => {
    const silver = fit({ type: "jewellery", category: "earrings", metal: "silver", colours: ["#C0C0C0"] });
    expect(silver.summer.band).toBe("fine");
    expect(silver.winter.band).toBe("great");
    const mixed = fit({ type: "jewellery", category: "necklace", metal: "mixed", colours: [] });
    expect(mixed.summer.band).not.toBe("off");
    expect(mixed.winter.band).not.toBe("off");
  });

  it("has no score without colours", () => {
    const f = fit({ colours: [] });
    expect(f.summer.score).toBeNull();
    expect(f.yearRound).toBe(false);
  });
});

describe("fit notes", () => {
  it("matches rules on tags", () => {
    const notes = fitNotes(item({ neckline: "v-neck", shoulder: "puff" }), profile);
    expect(notes.map((n) => n.kind)).toEqual(["prefer", "caution"]);
    expect(notes[0].rule).toBe("Wide shoulders");
  });

  it("uses subcategory words and category together", () => {
    const wide = item({ category: "trousers", subcategory: "Wide-leg trousers", rise: "high" });
    const notes = fitNotes(wide, profile).map((n) => n.note);
    expect(notes).toContain("Volume below the waist balances wide shoulders");
    expect(notes).toContain("High rise balances a longer torso");
    // A wide-leg top doesn't trigger the bottoms rule.
    expect(fitNotes(item({ subcategory: "wide sleeve top" }), profile)).toEqual([]);
  });

  it("skips disabled rules", () => {
    const off = applySettings(profile, { disabled_rules: ["Wide shoulders"] });
    expect(fitNotes(item({ neckline: "boat" }), off)).toEqual([]);
    expect(fitNotes(item({ neckline: "boat" }), profile)).toHaveLength(1);
  });

  it("compares inside leg with mine", () => {
    const trousers = (leg: number | null) => item({ category: "trousers", length: "full", inside_leg_cm: leg });
    expect(fitNotes(trousers(null), profile)[0].kind).toBe("info");
    const mine = applySettings(profile, { inside_leg_cm: 72 });
    expect(fitNotes(trousers(null), mine)[0].note).toMatch(/Add its inside leg/);
    expect(fitNotes(trousers(73), mine)[0].kind).toBe("prefer");
    expect(fitNotes(trousers(78), mine)[0].note).toMatch(/6 cm longer/);
    expect(fitNotes(trousers(66), mine)[0].note).toMatch(/6 cm shorter/);
    // Cropped trousers are short on purpose.
    expect(fitNotes(item({ category: "trousers", length: "ankle", inside_leg_cm: 60 }), mine)).toEqual([]);
  });
});

function bandOf(score: number) {
  return score >= 75 ? "great" : score >= 45 ? "fine" : "off";
}
