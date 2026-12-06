import { describe, expect, it } from "vitest";
import { applyFilters, filterHref, matchesFit, parseFilters } from "@/lib/filter";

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

describe("palette fit filter", () => {
  const fitItems = [
    { id: 1, type: "clothing", category: "top", colours: ["#C59C6E"], fit: { now: "great" as const, yearRound: true } },
    { id: 2, type: "clothing", category: "top", colours: ["#FFFFFF"], fit: { now: "off" as const, yearRound: false } },
    { id: 3, type: "clothing", category: "top", colours: ["#111111"], fit: { now: "fine" as const, yearRound: false } },
  ];
  it("filters by active register band and year-round", () => {
    expect(applyFilters(fitItems, { fit: "fits now" }).map((i) => i.id)).toEqual([1, 3]);
    expect(applyFilters(fitItems, { fit: "off now" }).map((i) => i.id)).toEqual([2]);
    expect(applyFilters(fitItems, { fit: "year-round" }).map((i) => i.id)).toEqual([1]);
  });
  it("parses the fit param", () => {
    expect(parseFilters({ fit: "year-round" }).fit).toBe("year-round");
    expect(parseFilters({ fit: "nope" }).fit).toBeUndefined();
    expect(matchesFit(undefined, "fits now")).toBe(false);
  });
});
