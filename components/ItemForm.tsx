"use client";

import { useState } from "react";
import type { ItemInput } from "@/lib/item-schema";
import {
  CATEGORIES,
  ITEM_TYPES,
  LENGTHS,
  METALS,
  NECKLINES,
  PATTERNS,
  RISES,
  SHOULDERS,
  STATUSES,
  hasInsideLeg,
  type ItemType,
} from "@/lib/taxonomy";
import { normaliseHex } from "@/lib/colours";
import { nextRotation, type Rotation } from "@/lib/rotate-client";

type Props = {
  initial: ItemInput;
  imageUrl: string;
  originalUrl?: string;
  colourNames?: Record<string, string>;
  aiChanged?: (field: keyof ItemInput, value: unknown) => boolean;
  saveLabel?: string;
  /** rotation: degrees clockwise the photo should be turned before saving (0 = unchanged). */
  onSave: (item: ItemInput, rotation: Rotation) => Promise<void>;
  onDelete?: () => Promise<void>;
  showStatus?: boolean;
};

export default function ItemForm({
  initial,
  imageUrl,
  originalUrl,
  colourNames,
  aiChanged,
  saveLabel = "Save",
  onSave,
  onDelete,
  showStatus,
}: Props) {
  const [item, setItem] = useState<ItemInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rotation, setRotation] = useState<Rotation>(0);
  const useOriginal = item.cutout_path === null && initial.cutout_path !== null;

  const set = <K extends keyof ItemInput>(k: K, v: ItemInput[K]) => setItem((p) => ({ ...p, [k]: v }));
  const changed = (k: keyof ItemInput) => aiChanged?.(k, item[k]) ?? false;

  const setType = (t: ItemType) =>
    setItem((p) => ({
      ...p,
      type: t,
      category: CATEGORIES[t].includes(p.category ?? "") ? p.category : CATEGORIES[t][0],
    }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSave(item, rotation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  const isClothing = item.type === "clothing";
  const isShoes = item.type === "shoes";
  const shownImage = useOriginal && originalUrl ? originalUrl : imageUrl;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="relative mx-auto w-full max-w-xs">
        <div className="photo-bg aspect-square w-full overflow-hidden rounded-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shownImage}
            alt=""
            className="h-full w-full object-contain transition-transform"
            style={{ transform: `rotate(${rotation}deg)` }}
          />
        </div>
        <button
          type="button"
          onClick={() => setRotation(nextRotation)}
          className="absolute right-2 bottom-2 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white/90 text-xl shadow-sm"
          aria-label="Rotate photo 90° clockwise"
          title="Rotate"
        >
          ↻
        </button>
      </div>
      {rotation !== 0 && <p className="text-center text-xs text-muted">Rotated {rotation}°. Saved when you save.</p>}

      {initial.cutout_path !== null && originalUrl && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={useOriginal}
            onChange={(e) => set("cutout_path", e.target.checked ? null : initial.cutout_path)}
          />
          Background removal looks wrong: use the original photo
        </label>
      )}

      <Field label="Type" changed={changed("type")}>
        <div className="flex flex-wrap gap-2">
          {ITEM_TYPES.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setType(t)}
              className={`chip ${item.type === t ? "chip-on" : ""}`}
            >
              {t}
            </button>
          ))}
        </div>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Category" changed={changed("category")}>
          <Select value={item.category} options={CATEGORIES[item.type]} onChange={(v) => set("category", v)} />
        </Field>
        <Field label="Subcategory" changed={changed("subcategory")}>
          <Text value={item.subcategory} onChange={(v) => set("subcategory", v)} placeholder="e.g. cardigan" />
        </Field>
      </div>

      <Field label="Colours (main first)" changed={changed("colours")}>
        <ColourEditor colours={item.colours} names={colourNames} onChange={(c) => set("colours", c)} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Pattern" changed={changed("pattern")}>
          <Select value={item.pattern} options={PATTERNS} onChange={(v) => set("pattern", v as ItemInput["pattern"])} />
        </Field>
        <Field label="Fabric" changed={changed("fabric")}>
          <Text value={item.fabric} onChange={(v) => set("fabric", v)} placeholder="e.g. wool" />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Formality" hint="lounge → formal" changed={changed("formality")}>
          <Scale value={item.formality} onChange={(v) => set("formality", v)} />
        </Field>
        <Field label="Warmth" hint="light → heavy" changed={changed("warmth")}>
          <Scale value={item.warmth} onChange={(v) => set("warmth", v)} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="OK in rain" changed={changed("rain_ok")}>
          <Select
            value={item.rain_ok == null ? null : item.rain_ok ? "yes" : "no"}
            options={["yes", "no"]}
            onChange={(v) => set("rain_ok", v == null ? null : v === "yes")}
          />
        </Field>
        <Field label="Metal" changed={changed("metal")}>
          <Select value={item.metal} options={METALS} onChange={(v) => set("metal", v as ItemInput["metal"])} />
        </Field>
      </div>

      {isClothing && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Neckline" changed={changed("neckline")}>
            <Select value={item.neckline} options={NECKLINES} onChange={(v) => set("neckline", v)} />
          </Field>
          <Field label="Shoulder / sleeve" changed={changed("shoulder")}>
            <Select value={item.shoulder} options={SHOULDERS} onChange={(v) => set("shoulder", v)} />
          </Field>
          <Field label="Rise" changed={changed("rise")}>
            <Select value={item.rise} options={RISES} onChange={(v) => set("rise", v)} />
          </Field>
          <Field label="Length" changed={changed("length")}>
            <Select value={item.length} options={LENGTHS} onChange={(v) => set("length", v)} />
          </Field>
        </div>
      )}

      {isClothing && hasInsideLeg(item.category) && (
        <Field label="Inside leg (cm)" hint="measure it: not from the photo">
          <input
            type="number"
            inputMode="decimal"
            step="0.5"
            min="40"
            max="110"
            className="input"
            aria-label="Inside leg (cm)"
            value={item.inside_leg_cm ?? ""}
            onChange={(e) => set("inside_leg_cm", e.target.value === "" ? null : Number(e.target.value))}
          />
        </Field>
      )}

      {isShoes && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Heel height (cm)" changed={changed("heel_height_cm")}>
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              max="30"
              className="input"
              value={item.heel_height_cm ?? ""}
              onChange={(e) => set("heel_height_cm", e.target.value === "" ? null : Number(e.target.value))}
            />
          </Field>
          <Field label="Walkability" hint="barely → all day" changed={changed("walkability")}>
            <Scale value={item.walkability} onChange={(v) => set("walkability", v)} />
          </Field>
        </div>
      )}

      {/* "Shop" (where it was bought) is hidden until phase 4/5 uses it; the column stays. */}
      <Field label="Brand" changed={changed("brand")}>
        <Text value={item.brand} onChange={(v) => set("brand", v)} />
      </Field>

      {showStatus && (
        <Field label="Status">
          <Select
            value={item.status}
            options={STATUSES}
            allowEmpty={false}
            onChange={(v) => set("status", (v ?? "active") as ItemInput["status"])}
          />
        </Field>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={busy || item.colours.length === 0} className="btn-primary flex-1">
          {busy ? "Saving…" : saveLabel}
        </button>
        {onDelete && (
          <button
            type="button"
            disabled={busy}
            className="btn-secondary"
            onClick={async () => {
              if (!confirm("Delete this item and its photos?")) return;
              setBusy(true);
              try {
                await onDelete();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Delete failed");
                setBusy(false);
              }
            }}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}

function Field({
  label,
  hint,
  changed,
  children,
}: {
  label: string;
  hint?: string;
  changed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex flex-col text-xs uppercase tracking-wide text-muted">
        <span>
          {label}
          {changed && <span className="ml-1 normal-case text-accent">· edited</span>}
        </span>
        {hint && <span className="whitespace-nowrap normal-case tracking-normal">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Select({
  value,
  options,
  onChange,
  allowEmpty = true,
}: {
  value: string | null;
  options: readonly string[];
  onChange: (v: string | null) => void;
  allowEmpty?: boolean;
}) {
  return (
    <select className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      {allowEmpty && <option value="">—</option>}
      {value && !options.includes(value) && <option value={value}>{value}</option>}
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function Text({
  value,
  onChange,
  placeholder,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  placeholder?: string;
}) {
  return (
    <input
      className="input"
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.trim() === "" ? null : e.target.value)}
    />
  );
}

function Scale({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          onClick={() => onChange(value === n ? null : n)}
          className={`chip flex-1 justify-center px-0 ${value === n ? "chip-on" : ""}`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

function ColourEditor({
  colours,
  names,
  onChange,
}: {
  colours: string[];
  names?: Record<string, string>;
  onChange: (c: string[]) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {colours.map((hex, i) => (
        <div key={hex} className="flex items-center gap-1 rounded-full border border-line bg-white py-1 pl-1 pr-2">
          <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-line" style={{ background: hex }}>
            <input
              type="color"
              aria-label={`Change colour ${hex}`}
              value={hex.toLowerCase()}
              className="absolute inset-0 opacity-0"
              onChange={(e) => {
                const h = normaliseHex(e.target.value);
                if (!h) return;
                onChange(colours.map((c, j) => (j === i ? h : c)).filter((c, j, a) => a.indexOf(c) === j));
              }}
            />
          </label>
          <span className="text-xs">
            {i === 0 ? "main · " : ""}
            {names?.[hex] ?? hex}
          </span>
          {i > 0 && (
            <button
              type="button"
              className="text-xs text-muted"
              title="Make main colour"
              onClick={() => onChange([hex, ...colours.filter((c) => c !== hex)])}
            >
              ↑
            </button>
          )}
          <button
            type="button"
            className="text-xs text-muted"
            aria-label={`Remove ${hex}`}
            onClick={() => onChange(colours.filter((c) => c !== hex))}
          >
            ×
          </button>
        </div>
      ))}
      <label className="chip cursor-pointer">
        + add
        <input
          type="color"
          className="sr-only"
          onChange={(e) => {
            const h = normaliseHex(e.target.value);
            if (h && !colours.includes(h)) onChange([...colours, h]);
          }}
        />
      </label>
    </div>
  );
}
