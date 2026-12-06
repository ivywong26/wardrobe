"use client";

import { useRouter } from "next/navigation";
import ItemForm from "@/components/ItemForm";
import { PHOTO_BUCKET } from "@/lib/env";
import { ItemInputSchema, type Item, type ItemInput } from "@/lib/item-schema";
import { rotateBlob, type Rotation } from "@/lib/rotate-client";
import { createClient } from "@/lib/supabase/browser";

/**
 * Rotate the stored photos. Writes them to NEW paths (so no cached copy of the old
 * orientation can be served) and returns the item pointing at them; the server
 * deletes the old files once the item is updated.
 */
async function rotateStored(item: ItemInput, rotation: Rotation): Promise<ItemInput> {
  const storage = createClient().storage.from(PHOTO_BUCKET);
  const stamp = Date.now().toString(36);
  const base = item.photo_path.replace(/(-r[0-9a-z]+)?\.jpg$/, "");
  const move = async (path: string, type: "image/jpeg" | "image/png", newPath: string) => {
    const { data, error } = await storage.download(path);
    if (error || !data) throw new Error(`Couldn't load photo to rotate: ${error?.message ?? "unknown"}`);
    const rotated = await rotateBlob(data, rotation, type);
    const up = await storage.upload(newPath, rotated, { contentType: type });
    if (up.error) throw new Error(`Couldn't save rotated photo: ${up.error.message}`);
    return newPath;
  };
  const photo_path = await move(item.photo_path, "image/jpeg", `${base}-r${stamp}.jpg`);
  const cutout_path = item.cutout_path
    ? await move(item.cutout_path, "image/png", `${base}-r${stamp}-cutout.png`)
    : null;
  return { ...item, photo_path, cutout_path };
}

type Props = { item: Item & { imageUrl: string | null; originalUrl: string | null } };

export default function EditItem({ item }: Props) {
  const router = useRouter();
  const initial: ItemInput = ItemInputSchema.parse(pickInput(item));
  const ai = item.ai_tags;
  const aiNames = ai ? Object.fromEntries(ai.colours.map((h, i) => [h, ai.colour_names[i] ?? h])) : undefined;

  return (
    <div className="card space-y-3">
      {item.corrected_fields.length > 0 && (
        <p className="text-xs text-muted">You corrected: {item.corrected_fields.join(", ")}</p>
      )}
      <ItemForm
        initial={initial}
        imageUrl={item.imageUrl ?? ""}
        originalUrl={item.originalUrl ?? undefined}
        colourNames={aiNames}
        showStatus
        onSave={async (form, rotation) => {
          const next = rotation === 0 ? form : await rotateStored(form, rotation);
          const res = await fetch(`/api/items/${item.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(next),
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(json.error ?? "Save failed");
          router.push("/");
          router.refresh();
        }}
        onDelete={async () => {
          const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
          if (!res.ok) throw new Error("Delete failed");
          router.push("/");
          router.refresh();
        }}
      />
    </div>
  );
}

function pickInput(i: Item): ItemInput {
  return {
    photo_path: i.photo_path,
    cutout_path: i.cutout_path,
    type: i.type,
    category: i.category,
    subcategory: i.subcategory,
    colours: i.colours,
    pattern: i.pattern,
    formality: i.formality,
    warmth: i.warmth,
    rain_ok: i.rain_ok,
    fabric: i.fabric,
    brand: i.brand,
    shop: i.shop,
    neckline: i.neckline,
    shoulder: i.shoulder,
    rise: i.rise,
    length: i.length,
    heel_height_cm: i.heel_height_cm == null ? null : Number(i.heel_height_cm),
    walkability: i.walkability,
    metal: i.metal,
    inside_leg_cm: i.inside_leg_cm == null ? null : Number(i.inside_leg_cm),
    status: i.status,
  };
}
