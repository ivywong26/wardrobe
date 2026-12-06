import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { activeRegister, applySettings, londonMonth, parsePalettes, parseProfile, toggleRule } from "@/lib/profile";

const csv = readFileSync("data/palettes.csv", "utf8");
const profile = parseProfile(JSON.parse(readFileSync("data/profile.json", "utf8")));

describe("data files", () => {
  it("has two 27-colour palettes", () => {
    const p = parsePalettes(csv);
    expect(p.summer).toHaveLength(27);
    expect(p.winter).toHaveLength(27);
    expect(p.summer[0]).toEqual({ register: "summer", group: "neutral", name: "Camel", hex: "#C59C6E" });
  });
  it("rejects a bad palette row", () => {
    expect(() => parsePalettes("register,group,name,hex\nautumn,x,Y,#000000")).toThrow(/bad row/);
  });
  it("profile months cover the year once", () => {
    const all = [...profile.registers.summer.active_months, ...profile.registers.winter.active_months].sort((a, b) => a - b);
    expect(all).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
});

describe("active register", () => {
  const at = (iso: string) => new Date(iso);
  it("follows the month in London", () => {
    expect(activeRegister(profile, {}, at("2026-12-06T12:00:00Z")).register).toBe("winter");
    expect(activeRegister(profile, {}, at("2026-07-01T12:00:00Z")).register).toBe("summer");
    // 31 Oct 23:30 UTC is still October in London (GMT); 31 Mar 23:30 UTC is 1 April (BST).
    expect(londonMonth(at("2026-03-31T23:30:00Z"))).toBe(4);
  });
  it("can be set by hand", () => {
    const a = activeRegister(profile, { register_override: "summer" }, at("2026-12-06T12:00:00Z"));
    expect(a).toMatchObject({ register: "summer", reason: "override" });
  });
  it("uses edited winter months", () => {
    const p = applySettings(profile, { winter_months: [10, 11, 12, 1, 2, 3] });
    expect(p.registers.summer.active_months).toEqual([4, 5, 6, 7, 8, 9]);
    expect(activeRegister(p, {}, at("2026-10-15T12:00:00Z")).register).toBe("winter");
  });
});

describe("settings", () => {
  it("records only differences from profile.json", () => {
    let s = toggleRule({}, "Wide shoulders", false, true);
    expect(s.disabled_rules).toEqual(["Wide shoulders"]);
    s = toggleRule(s, "Wide shoulders", true, true);
    expect(s.disabled_rules).toEqual([]);
    expect(s.enabled_rules).toEqual([]);
    expect(toggleRule({}, "X", true, false).enabled_rules).toEqual(["X"]);
  });
  it("applies switches", () => {
    const p = applySettings(profile, { disabled_rules: ["Longer torso"], inside_leg_cm: 71 });
    expect(p.fit_rules.find((r) => r.name === "Longer torso")!.enabled).toBe(false);
    expect(p.inside_leg_cm).toBe(71);
    expect(applySettings(profile, null)).toEqual(profile);
  });
});
