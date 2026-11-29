import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { tagItem, TaggingError } from "@/lib/tagging";

const Body = z.object({
  // ~1024px JPEG of the cut-out on grey, base64 without the data: prefix.
  imageBase64: z.string().min(100).max(4_000_000),
  candidates: z
    .array(z.object({ hex: z.string().regex(/^#[0-9A-F]{6}$/), share: z.number().min(0).max(1) }))
    .max(12),
});

export async function POST(request: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  try {
    const tags = await tagItem(parsed.data);
    return NextResponse.json({ tags });
  } catch (err) {
    if (err instanceof TaggingError) return NextResponse.json({ error: err.message }, { status: 422 });
    console.error("tagging failed", err);
    return NextResponse.json(
      { error: "Tagging failed. You can fill the tags in by hand or try again." },
      { status: 502 },
    );
  }
}
