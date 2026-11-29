"use client";

import { useRouter } from "next/navigation";
import ItemForm from "@/components/ItemForm";
import { ItemInputSchema, type Item, type ItemInput } from "@/lib/item-schema";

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
        onSave={async (next) => {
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
    status: i.status,
  };
}
