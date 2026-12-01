import { NextResponse } from "next/server";
import { z } from "zod";
import { AiTagsSchema, diffCorrections, ItemInputSchema } from "@/lib/item-schema";
import { getUser } from "@/lib/supabase/server";

const Body = z.object({ item: ItemInputSchema, ai_tags: AiTagsSchema.nullable() });

export async function POST(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid item", issues: parsed.error.issues }, { status: 400 });
  }
  const { item, ai_tags } = parsed.data;

  // Photos must live in the user's own folder.
  for (const p of [item.photo_path, item.cutout_path]) {
    if (p && !p.startsWith(`${user.id}/`)) return NextResponse.json({ error: "Bad photo path" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("items")
    .insert({ ...item, user_id: user.id, ai_tags, corrected_fields: diffCorrections(ai_tags, item) })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id }, { status: 201 });
}
