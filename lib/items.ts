import "server-only";
import { PHOTO_BUCKET } from "./env";
import type { Item } from "./item-schema";
import { createClient } from "./supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Attach short-lived signed URLs for display (bucket is private). */
export async function withImageUrls<T extends Pick<Item, "photo_path" | "cutout_path">>(
  supabase: Supabase,
  items: T[],
): Promise<(T & { imageUrl: string | null; originalUrl: string | null })[]> {
  const paths = [...new Set(items.flatMap((i) => [i.photo_path, i.cutout_path].filter(Boolean) as string[]))];
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 60 * 60);
    data?.forEach((d) => d.path && d.signedUrl && urls.set(d.path, d.signedUrl));
  }
  return items.map((i) => ({
    ...i,
    imageUrl: urls.get(i.cutout_path ?? i.photo_path) ?? urls.get(i.photo_path) ?? null,
    originalUrl: urls.get(i.photo_path) ?? null,
  }));
}
