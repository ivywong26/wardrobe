"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import ItemForm from "@/components/ItemForm";
import { PHOTO_BUCKET } from "@/lib/env";
import { processPhoto } from "@/lib/image-client";
import { rotateBlob, type Rotation } from "@/lib/rotate-client";
import { tagsToInput, type AiTags, type ItemInput } from "@/lib/item-schema";
import { createClient } from "@/lib/supabase/browser";

type Entry = {
  id: string;
  file: File;
  state: "queued" | "working" | "review" | "saved" | "error";
  stage?: string;
  error?: string;
  previewUrl?: string;
  originalUrl?: string;
  input?: ItemInput;
  ai?: AiTags | null;
  tagError?: string;
  blobs?: { original: Blob; cutout: Blob | null };
};

export default function UploadQueue() {
  const [entries, setEntriesState] = useState<Entry[]>([]);
  const entriesRef = useRef<Entry[]>([]);
  const [removeBg, setRemoveBg] = useState(true);
  const running = useRef(false);
  const [supabase] = useState(createClient);

  // Keep a ref in sync so the processing loop always sees the latest queue.
  const setEntries = useCallback((fn: (es: Entry[]) => Entry[]) => {
    entriesRef.current = fn(entriesRef.current);
    setEntriesState(entriesRef.current);
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<Entry>) => setEntries((es) => es.map((e) => (e.id === id ? { ...e, ...patch } : e))),
    [setEntries],
  );

  const work = useCallback(
    async (entry: Entry) => {
      update(entry.id, { state: "working", stage: "Preparing photo" });
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Signed out. Reload and sign in again.");

      const p = await processPhoto(entry.file, {
        removeBackground: removeBg,
        onStage: (stage) => update(entry.id, { stage }),
      });

      update(entry.id, { stage: "Uploading" });
      const base = `${auth.user.id}/${entry.id}`;
      const photo_path = `${base}.jpg`;
      const up1 = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(photo_path, p.original, { contentType: "image/jpeg", upsert: true });
      if (up1.error) throw new Error(`Upload failed: ${up1.error.message}`);
      let cutout_path: string | null = null;
      if (p.cutout) {
        cutout_path = `${base}-cutout.png`;
        const up2 = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(cutout_path, p.cutout, { contentType: "image/png", upsert: true });
        if (up2.error) cutout_path = null;
      }

      update(entry.id, { stage: "Asking Claude for tags" });
      let ai: AiTags | null = null;
      let tagError: string | undefined;
      try {
        const res = await fetch("/api/tag", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: p.tagJpegBase64, candidates: p.candidates }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Tagging failed");
        ai = json.tags as AiTags;
      } catch (err) {
        tagError = err instanceof Error ? err.message : "Tagging failed";
      }

      const input: ItemInput = ai
        ? tagsToInput(ai, photo_path, cutout_path)
        : {
            ...blankInput(photo_path, cutout_path),
            colours: p.candidates.slice(0, 3).map((c) => c.hex),
          };

      update(entry.id, {
        state: "review",
        stage: undefined,
        previewUrl: p.previewUrl,
        originalUrl: URL.createObjectURL(p.original),
        input,
        ai,
        tagError,
        blobs: { original: p.original, cutout: p.cutout },
      });
    },
    [removeBg, supabase, update],
  );

  // Process one photo at a time: background removal is heavy on a phone.
  const pump = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (;;) {
        const next = entriesRef.current.find((e) => e.state === "queued");
        if (!next) break;
        try {
          await work(next);
        } catch (err) {
          update(next.id, { state: "error", error: err instanceof Error ? err.message : String(err) });
        }
      }
    } finally {
      running.current = false;
    }
  }, [update, work]);

  function addFiles(files: FileList | null) {
    if (!files) return;
    const added = Array.from(files)
      .filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name))
      .map((file) => ({ id: crypto.randomUUID(), file, state: "queued" as const }));
    setEntries((es) => [...es, ...added]);
    void pump();
  }

  async function save(entry: Entry, item: ItemInput, rotation: Rotation) {
    let previewUrl = entry.previewUrl;
    if (rotation !== 0 && entry.blobs) {
      // Not yet shown anywhere else, so overwrite the uploaded files in place.
      const original = await rotateBlob(entry.blobs.original, rotation, "image/jpeg");
      const r1 = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(item.photo_path, original, { contentType: "image/jpeg", upsert: true });
      if (r1.error) throw new Error(`Rotate failed: ${r1.error.message}`);
      let cutout: Blob | null = null;
      if (entry.blobs.cutout && item.cutout_path) {
        cutout = await rotateBlob(entry.blobs.cutout, rotation, "image/png");
        const r2 = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(item.cutout_path, cutout, { contentType: "image/png", upsert: true });
        if (r2.error) throw new Error(`Rotate failed: ${r2.error.message}`);
      }
      previewUrl = URL.createObjectURL(cutout ?? original);
      update(entry.id, { blobs: { original, cutout: cutout ?? entry.blobs.cutout }, previewUrl });
    }
    const res = await fetch("/api/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item, ai_tags: entry.ai ?? null }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? "Save failed");
    update(entry.id, { state: "saved", input: item, previewUrl });
  }

  const pending = entries.filter((e) => e.state === "queued" || e.state === "working").length;
  const toReview = entries.filter((e) => e.state === "review").length;
  const saved = entries.filter((e) => e.state === "saved").length;

  return (
    <div className="space-y-6">
      <div className="card space-y-3">
        <label className="btn-primary block cursor-pointer text-center">
          Choose or take photos
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            data-testid="file-input"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={removeBg} onChange={(e) => setRemoveBg(e.target.checked)} />
          Remove backgrounds (first use downloads a ~40 MB model)
        </label>
        <p className="text-xs text-muted">
          Best results: daylight, plain background, one item per photo. You can pick several photos at once.
        </p>
        {entries.length > 0 && (
          <p className="text-sm" data-testid="queue-status">
            {pending > 0 && `${pending} processing · `}
            {toReview} to review · {saved} saved
          </p>
        )}
      </div>

      {entries.map((e) => (
        <div key={e.id} className="card" data-testid="queue-entry">
          {(e.state === "queued" || e.state === "working") && (
            <p className="text-sm">
              <span className="font-medium">{e.file.name}</span> — {e.state === "queued" ? "Waiting" : e.stage}…
            </p>
          )}
          {e.state === "error" && (
            <div className="space-y-2 text-sm">
              <p className="text-red-700">
                {e.file.name}: {e.error}
              </p>
              <button className="btn-secondary" onClick={() => {
                  update(e.id, { state: "queued", error: undefined });
                  void pump();
                }}>
                Retry
              </button>
            </div>
          )}
          {e.state === "saved" && (
            <div className="flex items-center gap-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.previewUrl} alt="" className="photo-bg h-12 w-12 rounded object-contain" />
              <span>
                Saved: {e.input?.subcategory ?? e.input?.category ?? e.input?.type}
              </span>
            </div>
          )}
          {e.state === "review" && e.input && e.previewUrl && (
            <div className="space-y-3">
              {e.tagError ? (
                <p className="text-sm text-red-700">{e.tagError}</p>
              ) : (
                <p className="text-sm text-muted">Check Claude&apos;s tags and correct anything that&apos;s wrong.</p>
              )}
              <ItemForm
                initial={e.input}
                imageUrl={e.previewUrl}
                originalUrl={e.originalUrl}
                colourNames={e.ai ? Object.fromEntries(e.ai.colours.map((h, i) => [h, e.ai!.colour_names[i] ?? h])) : undefined}
                aiChanged={e.ai ? (field, value) => changedFromAi(e.input!, field, value) : undefined}
                saveLabel="Confirm and save"
                onSave={(item, rotation) => save(e, item, rotation)}
              />
            </div>
          )}
        </div>
      ))}

      {saved > 0 && pending === 0 && toReview === 0 && (
        <Link href="/" className="btn-secondary block text-center">
          Back to wardrobe
        </Link>
      )}
    </div>
  );
}

function changedFromAi(original: ItemInput, field: keyof ItemInput, value: unknown) {
  return JSON.stringify(original[field] ?? null) !== JSON.stringify(value ?? null);
}

function blankInput(photo_path: string, cutout_path: string | null): ItemInput {
  return {
    photo_path,
    cutout_path,
    type: "clothing",
    category: null,
    subcategory: null,
    colours: [],
    pattern: null,
    formality: null,
    warmth: null,
    rain_ok: null,
    fabric: null,
    brand: null,
    shop: null,
    neckline: null,
    shoulder: null,
    rise: null,
    length: null,
    heel_height_cm: null,
    walkability: null,
    metal: null,
    inside_leg_cm: null,
    status: "active",
  };
}
