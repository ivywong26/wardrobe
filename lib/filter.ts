import { colourFamily, COLOUR_FAMILIES, type ColourFamily } from "./colours";
import type { Band } from "./palette-fit";
import { ITEM_TYPES, type ItemType } from "./taxonomy";

export const FIT_FILTERS = ["fits now", "year-round", "off now"] as const;
export type FitFilter = (typeof FIT_FILTERS)[number];

export type Filters = { type?: ItemType; category?: string; colour?: ColourFamily; fit?: FitFilter };

/** `fit` is the palette fit in the active register (phase 2), worked out before filtering. */
type Filterable = {
  type: string;
  category: string | null;
  colours: string[];
  fit?: { now: Band | null; yearRound: boolean };
};

export function matchesFit(fit: Filterable["fit"], f: FitFilter | undefined): boolean {
  if (!f) return true;
  if (!fit) return false;
  if (f === "year-round") return fit.yearRound;
  if (f === "fits now") return fit.now === "great" || fit.now === "fine";
  return fit.now === "off";
}

export function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]) || undefined;
  const type = one("type");
  const colour = one("colour");
  const fit = one("fit");
  return {
    type: ITEM_TYPES.includes(type as ItemType) ? (type as ItemType) : undefined,
    category: one("category"),
    colour: COLOUR_FAMILIES.includes(colour as ColourFamily) ? (colour as ColourFamily) : undefined,
    fit: FIT_FILTERS.includes(fit as FitFilter) ? (fit as FitFilter) : undefined,
  };
}

/** Colour matches if ANY of the item's colours is in the family. */
export function applyFilters<T extends Filterable>(items: T[], f: Filters): T[] {
  return items.filter(
    (i) =>
      (!f.type || i.type === f.type) &&
      (!f.category || i.category === f.category) &&
      (!f.colour || i.colours.some((h) => colourFamily(h) === f.colour)) &&
      matchesFit(i.fit, f.fit),
  );
}

export function filterHref(current: Filters, change: Partial<Record<keyof Filters, string | undefined>>) {
  const next: Record<string, string | undefined> = { ...current, ...change };
  if (change.type !== undefined && change.type !== current.type) next.category = undefined;
  const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
  return qs ? `/?${qs}` : "/";
}
