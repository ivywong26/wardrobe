import { describe, expect, it } from "vitest";
import { applyFilters, filterHref, parseFilters } from "@/lib/filter";

const items = [
  { id: 1, type: "clothing", category: "knitwear", colours: ["#C59C6E"] },
  { id: 2, type: "shoes", category: "boots", colours: ["#141212", "#C59C6E"] },
  { id: 3, type: "bag", category: "tote", colours: ["#20666C"] },
];

describe("filters", () => {
  it("parses and ignores junk", () => {
    expect(parseFilters({ type: "shoes", colour: "neon", category: "boots" })).toEqual({
      type: "shoes",
      category: "boots",
      colour: undefined,
    });
  });
  it("filters by type, category and any colour", () => {
    expect(applyFilters(items, { colour: "brown/camel" }).map((i) => i.id)).toEqual([1, 2]);
    expect(applyFilters(items, { type: "shoes", colour: "black" }).map((i) => i.id)).toEqual([2]);
    expect(applyFilters(items, { category: "tote" }).map((i) => i.id)).toEqual([3]);
  });
  it("builds hrefs and clears category when type changes", () => {
    expect(filterHref({ type: "clothing", category: "knitwear" }, { type: "shoes" })).toBe("/?type=shoes");
    expect(filterHref({ type: "clothing" }, { type: undefined })).toBe("/");
    expect(filterHref({}, { colour: "white/cream" })).toBe("/?colour=white%2Fcream");
  });
});
