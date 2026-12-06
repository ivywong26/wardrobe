import { NextResponse } from "next/server";
import { z } from "zod";
import { PALETTE_CHECKS } from "@/lib/item-schema";
import { getUser } from "@/lib/supabase/server";

const Body = z.object({ check: z.enum(PALETTE_CHECKS).nullable() });

/** My gut check on an item's palette scores (phase 2 "done when" measure). */
export async function PUT(request: Request, ctx: RouteContext<"/api/items/[id]/check">) {
  const { id } = await ctx.params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid check" }, { status: 400 });

  const { data, error } = await supabase
    .from("items")
    .update({ palette_check: parsed.data.check })
    .eq("id", id)
    .select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
