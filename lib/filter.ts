import { colourFamily, COLOUR_FAMILIES, type ColourFamily } from "./colours";
import { ITEM_TYPES, type ItemType } from "./taxonomy";

export type Filters = { type?: ItemType; category?: string; colour?: ColourFamily };

type Filterable = { type: string; category: string | null; colours: string[] };

export function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]) || undefined;
  const type = one("type");
  const colour = one("colour");
  return {
    type: ITEM_TYPES.includes(type as ItemType) ? (type as ItemType) : undefined,
    category: one("category"),
    colour: COLOUR_FAMILIES.includes(colour as ColourFamily) ? (colour as ColourFamily) : undefined,
  };
}

/** Colour matches if ANY of the item's colours is in the family. */
export function applyFilters<T extends Filterable>(items: T[], f: Filters): T[] {
  return items.filter(
    (i) =>
      (!f.type || i.type === f.type) &&
      (!f.category || i.category === f.category) &&
      (!f.colour || i.colours.some((h) => colourFamily(h) === f.colour)),
  );
}

export function filterHref(current: Filters, change: Partial<Record<keyof Filters, string | undefined>>) {
  const next: Record<string, string | undefined> = { ...current, ...change };
  if (change.type !== undefined && change.type !== current.type) next.category = undefined;
  const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
  return qs ? `/?${qs}` : "/";
}
