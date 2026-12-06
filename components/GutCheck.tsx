"use client";

import { useState } from "react";
import type { PaletteCheck } from "@/lib/item-schema";

const OPTIONS: { value: PaletteCheck; label: string }[] = [
  { value: "agree", label: "About right" },
  { value: "too_generous", label: "Too generous" },
  { value: "too_harsh", label: "Too harsh" },
];

/** "Do these scores match your gut?" Tap again to clear. */
export default function GutCheck({ itemId, initial }: { itemId: string; initial: PaletteCheck | null }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function choose(v: PaletteCheck) {
    const next = value === v ? null : v;
    const prev = value;
    setValue(next);
    setError(null);
    const res = await fetch(`/api/items/${itemId}/check`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ check: next }),
    }).catch(() => null);
    if (!res?.ok) {
      setValue(prev);
      setError("Couldn't save. Try again.");
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm">Do these scores match your gut?</p>
      <div className="flex gap-2" role="group" aria-label="Gut check">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => choose(o.value)}
            className={`chip min-h-10 flex-1 justify-center px-1 whitespace-nowrap normal-case ${value === o.value ? "chip-on" : ""}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
