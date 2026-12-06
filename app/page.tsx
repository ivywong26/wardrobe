import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BAND_DOT, BAND_LABEL } from "@/components/FitBadge";
import { COLOUR_FAMILIES } from "@/lib/colours";
import { applyFilters, filterHref, FIT_FILTERS, parseFilters, type Filters } from "@/lib/filter";
import type { Item } from "@/lib/item-schema";
import { withImageUrls } from "@/lib/items";
import { paletteFit, type FitItem } from "@/lib/palette-fit";
import { activeRegister } from "@/lib/profile";
import { loadProfile } from "@/lib/profile-data";
import { getUser } from "@/lib/supabase/server";
import { CATEGORIES, ITEM_TYPES } from "@/lib/taxonomy";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight whitespace-nowrap">Ivy&apos;s wardrobe</h1>
        <div className="flex items-center gap-2">
          <Link href="/palette" className="btn-secondary px-3 py-2 text-sm whitespace-nowrap">
            Palette
          </Link>
          <Link href="/items/new" className="btn-primary px-3 py-2 text-sm whitespace-nowrap">
            + Add
          </Link>
        </div>
      </header>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Grid searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Grid({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  await connection(); // Supabase checks token expiry against the clock: request time only.
  const filters = parseFilters(await searchParams);
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const [{ data, error }, { profile, settings, palettes }] = await Promise.all([
    supabase
      .from("items")
      .select(
        "id, type, category, subcategory, colours, metal, pattern, neckline, shoulder, rise, length, inside_leg_cm, photo_path, cutout_path, status",
      )
      .neq("status", "discarded")
      .order("created_at", { ascending: false }),
    loadProfile(supabase),
  ]);
  if (error) return <p className="text-sm text-red-700">Couldn&apos;t load items: {error.message}</p>;

  const active = activeRegister(profile, settings, new Date());
  const all = ((data ?? []) as (FitItem & Pick<Item, "id" | "photo_path" | "cutout_path" | "status">)[]).map((i) => {
    const f = paletteFit(i, palettes, profile);
    return { ...i, fit: { now: f[active.register].band, yearRound: f.yearRound } };
  });
  const shown = await withImageUrls(supabase, applyFilters(all, filters));

  return (
    <>
      <FilterBar filters={filters} register={active.register} />
      <p className="text-xs text-muted" data-testid="item-count">
        {shown.length} of {all.length} items
      </p>
      {all.length === 0 ? (
        <div className="card text-center text-sm">
          Nothing here yet. <Link href="/items/new" className="underline">Add your first items</Link>.
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {shown.map((i) => (
            <li key={i.id}>
              <Link href={`/items/${i.id}`} className="block overflow-hidden rounded-xl border border-line bg-white">
                <div className="photo-bg relative aspect-square">
                  {i.fit.now && (
                    <span
                      className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white"
                      style={{ background: BAND_DOT[i.fit.now] }}
                      title={`${BAND_LABEL[i.fit.now]} for ${active.register}`}
                      aria-label={`${BAND_LABEL[i.fit.now]} for ${active.register}`}
                      data-testid="fit-dot"
                    />
                  )}
                  {i.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.imageUrl} alt={i.subcategory ?? i.category ?? i.type} className="h-full w-full object-contain" loading="lazy" />
                  )}
                </div>
                <div className="flex items-center gap-1 px-2 py-1">
                  {i.colours.slice(0, 4).map((h) => (
                    <span key={h} className="h-3 w-3 rounded-full border border-line" style={{ background: h }} />
                  ))}
                  <span className="ml-auto truncate text-[11px] text-muted">{i.subcategory ?? i.category}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function FilterBar({ filters, register }: { filters: Filters; register: string }) {
  const row = "flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]";
  return (
    <nav className="space-y-2" aria-label="Filters">
      <div className={row}>
        <Chip href={filterHref(filters, { type: undefined, category: undefined })} on={!filters.type} label="All" />
        {ITEM_TYPES.map((t) => (
          <Chip key={t} href={filterHref(filters, { type: t })} on={filters.type === t} label={t} />
        ))}
      </div>
      {filters.type && (
        <div className={row}>
          {CATEGORIES[filters.type].map((c) => (
            <Chip
              key={c}
              href={filterHref(filters, { category: filters.category === c ? undefined : c })}
              on={filters.category === c}
              label={c}
            />
          ))}
        </div>
      )}
      <div className={row}>
        {FIT_FILTERS.map((f) => (
          <Chip
            key={f}
            href={filterHref(filters, { fit: filters.fit === f ? undefined : f })}
            on={filters.fit === f}
            label={f === "fits now" ? `fits ${register}` : f === "off now" ? `off for ${register}` : f}
          />
        ))}
      </div>
      <div className={row}>
        {COLOUR_FAMILIES.map((c) => (
          <Chip
            key={c}
            href={filterHref(filters, { colour: filters.colour === c ? undefined : c })}
            on={filters.colour === c}
            label={c}
          />
        ))}
      </div>
    </nav>
  );
}

function Chip({ href, on, label }: { href: string; on: boolean; label: string }) {
  return (
    <Link href={href} className={`chip shrink-0 ${on ? "chip-on" : ""}`} scroll={false}>
      {label}
    </Link>
  );
}
