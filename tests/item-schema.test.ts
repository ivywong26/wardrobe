import { describe, expect, it } from "vitest";
import { cleanTags, diffCorrections, tagsToInput, type AiTags } from "@/lib/item-schema";
import { isNearFace } from "@/lib/taxonomy";

const base: AiTags = {
  type: "clothing",
  category: "knitwear",
  subcategory: "cardigan",
  colours: ["#c59c6e", "#20666C", "#c59c6e", "nope"],
  colour_names: ["camel", "teal", "camel", "x"],
  pattern: "solid",
  formality: 7,
  warmth: 0,
  rain_ok: false,
  fabric: "wool",
  brand: null,
  neckline: "v-neck",
  shoulder: "set-in",
  rise: null,
  length: "hip",
  heel_height_cm: 3,
  walkability: 4,
  metal: "gold",
};

describe("cleanTags", () => {
  it("normalises colours, clamps scales and nulls fields that don't apply", () => {
    const t = cleanTags(base);
    expect(t.colours).toEqual(["#C59C6E", "#20666C"]);
    expect(t.colour_names).toEqual(["camel", "teal"]);
    expect(t.formality).toBe(5);
    expect(t.warmth).toBe(1);
    expect(t.heel_height_cm).toBeNull();
    expect(t.walkability).toBeNull();
    expect(t.neckline).toBe("v-neck");
  });

  it("keeps shoe fields for shoes and drops clothing fit fields", () => {
    const t = cleanTags({ ...base, type: "shoes", category: "boots", heel_height_cm: 4.3 });
    expect(t.neckline).toBeNull();
    expect(t.heel_height_cm).toBe(4.5);
    expect(t.walkability).toBe(4);
  });

  it("fixes a category from the wrong type", () => {
    expect(cleanTags({ ...base, type: "bag", category: "knitwear" }).category).toBe("tote");
  });

  it("falls back to the measured main colour when none are valid", () => {
    expect(cleanTags({ ...base, colours: ["bad"] }, ["#111111"]).colours).toEqual(["#111111"]);
  });
});

describe("diffCorrections", () => {
  const ai = cleanTags(base);
  const input = tagsToInput(ai, "u/a.jpg", "u/a-cutout.png");

  it("is empty when nothing changed (case/whitespace insensitive)", () => {
    expect(diffCorrections(ai, { ...input, fabric: " Wool " })).toEqual([]);
  });

  it("lists changed fields, including main-colour swaps", () => {
    const out = diffCorrections(ai, { ...input, colours: ["#20666C", "#C59C6E"], warmth: 3, brand: "M&S" });
    expect(out).toEqual(["colours", "warmth", "brand"]);
  });

  it("ignores shop (not an AI field) and returns [] without AI tags", () => {
    expect(diffCorrections(ai, { ...input, shop: "Vinted" })).toEqual([]);
    expect(diffCorrections(null, input)).toEqual([]);
  });
});

describe("isNearFace", () => {
  it("derives from category", () => {
    expect(isNearFace("blouse")).toBe(true);
    expect(isNearFace("trainers")).toBe(false);
    expect(isNearFace(null)).toBe(false);
  });
});
