import { NextResponse } from "next/server";
import { SettingsSchema } from "@/lib/profile";
import { getUser } from "@/lib/supabase/server";

/** Save my switches (rules on/off, register months, manual register, inside leg). */
export async function PUT(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = SettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings", issues: parsed.error.issues }, { status: 400 });
  }
  const { error } = await supabase
    .from("profile")
    .upsert({ user_id: user.id, settings: parsed.data }, { onConflict: "user_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
