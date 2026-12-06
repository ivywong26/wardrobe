import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import PaletteFitCard from "@/components/PaletteFitCard";
import type { Item } from "@/lib/item-schema";
import { withImageUrls } from "@/lib/items";
import { fitNotes, paletteFit } from "@/lib/palette-fit";
import { activeRegister } from "@/lib/profile";
import { loadProfile } from "@/lib/profile-data";
import { getUser } from "@/lib/supabase/server";
import EditItem from "./EditItem";

export default function ItemPage({ params }: PageProps<"/items/[id]">) {
  return (
    <main className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href="/" className="text-sm text-muted">
          ← Wardrobe
        </Link>
        <h1 className="text-xl font-semibold">Edit item</h1>
      </header>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <ItemLoader params={params} />
      </Suspense>
    </main>
  );
}

async function ItemLoader({ params }: { params: PageProps<"/items/[id]">["params"] }) {
  await connection(); // Supabase checks token expiry against the clock: request time only.
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const [{ data }, { profile, settings, palettes }] = await Promise.all([
    supabase.from("items").select("*").eq("id", id).maybeSingle(),
    loadProfile(supabase),
  ]);
  if (!data) notFound();
  const [item] = await withImageUrls(supabase, [data as Item]);
  const active = activeRegister(profile, settings, new Date());
  return (
    <>
      <PaletteFitCard
        itemId={item.id}
        fit={paletteFit(item, palettes, profile)}
        notes={fitNotes(item, profile)}
        active={active.register}
        check={item.palette_check ?? null}
      />
      <EditItem item={item} />
    </>
  );
}
