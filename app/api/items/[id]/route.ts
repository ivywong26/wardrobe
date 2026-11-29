import { NextResponse } from "next/server";
import { PHOTO_BUCKET } from "@/lib/env";
import { diffCorrections, ItemInputSchema, type AiTags } from "@/lib/item-schema";
import { getUser } from "@/lib/supabase/server";

export async function PATCH(request: Request, ctx: RouteContext<"/api/items/[id]">) {
  const { id } = await ctx.params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = ItemInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid item", issues: parsed.error.issues }, { status: 400 });
  }

  const { data: existing, error: readErr } = await supabase
    .from("items")
    .select("ai_tags, photo_path, cutout_path")
    .eq("id", id)
    .single();
  if (readErr || !existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Photo paths can't be repointed by an edit; the cut-out can only be dropped.
  const item = {
    ...parsed.data,
    photo_path: existing.photo_path,
    cutout_path: parsed.data.cutout_path === null ? null : existing.cutout_path,
  };

  const { error } = await supabase
    .from("items")
    .update({ ...item, corrected_fields: diffCorrections(existing.ai_tags as AiTags | null, item) })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/items/[id]">) {
  const { id } = await ctx.params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { data: existing } = await supabase.from("items").select("photo_path, cutout_path").eq("id", id).single();
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const paths = [existing.photo_path, existing.cutout_path].filter(Boolean) as string[];
  await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  return NextResponse.json({ ok: true });
}
