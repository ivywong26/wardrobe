"use client";
// Browser-only image pipeline: resize -> remove background -> measure colours
// -> make a small JPEG for tagging. Nothing here runs on the server.

import { extractColours, type ColourCandidate } from "./colours";

const ORIGINAL_MAX = 2000; // stored original
const CUTOUT_MAX = 1280; // background-removal input (speed vs quality on a phone)
const TAG_MAX = 1024; // what Claude sees
const TAG_BACKDROP = "#C8C8C8"; // mid grey so neither white nor black items vanish

export type Processed = {
  original: Blob; // JPEG
  cutout: Blob | null; // PNG with transparency, null if removal failed
  tagJpegBase64: string;
  candidates: ColourCandidate[];
  previewUrl: string; // object URL of cutout (or original)
};

async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  // imageOrientation honours EXIF rotation from phone cameras.
  return createImageBitmap(file, { imageOrientation: "from-image" });
}

function fit(w: number, h: number, max: number) {
  const s = Math.min(1, max / Math.max(w, h));
  return [Math.round(w * s), Math.round(h * s)] as const;
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas not supported");
  return [c, ctx] as const;
}

function toBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Encode failed"))), type, quality));
}

async function resized(bmp: ImageBitmap, max: number, type = "image/jpeg", q = 0.9) {
  const [w, h] = fit(bmp.width, bmp.height, max);
  const [c, ctx] = canvas(w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  return toBlob(c, type, q);
}

let removerPromise: Promise<typeof import("@imgly/background-removal")> | null = null;
function loadRemover() {
  // Loaded on first use only: the model (~40 MB) downloads once, then the browser caches it.
  removerPromise ??= import("@imgly/background-removal");
  return removerPromise;
}

export async function processPhoto(
  file: File,
  opts: { removeBackground?: boolean; onStage?: (s: string) => void } = {},
): Promise<Processed> {
  const { removeBackground = true, onStage } = opts;
  const bmp = await loadBitmap(file);
  const original = await resized(bmp, ORIGINAL_MAX);

  let cutout: Blob | null = null;
  if (removeBackground) {
    try {
      onStage?.("Removing background");
      const { removeBackground: remove } = await loadRemover();
      const input = await resized(bmp, CUTOUT_MAX, "image/png");
      cutout = await remove(input, {
        model: "isnet_quint8",
        output: { format: "image/png" },
        progress: (key, cur, total) => {
          if (key.startsWith("fetch")) onStage?.(`Downloading model ${Math.round((cur / total) * 100)}%`);
        },
      });
    } catch (err) {
      console.warn("Background removal failed; using original", err);
      cutout = null;
    }
  }

  onStage?.("Measuring colours");
  const src = await loadBitmap(cutout ?? original);
  const [w, h] = fit(src.width, src.height, TAG_MAX);

  // Colours from the cut-out pixels only (transparent background is skipped).
  const [mc, mctx] = canvas(w, h);
  mctx.drawImage(src, 0, 0, w, h);
  const pixels = mctx.getImageData(0, 0, w, h).data;
  const candidates = extractColours(pixels);

  // Tagging image: cut-out on a flat grey backdrop, as JPEG.
  const [tc, tctx] = canvas(w, h);
  tctx.fillStyle = TAG_BACKDROP;
  tctx.fillRect(0, 0, w, h);
  tctx.drawImage(mc, 0, 0);
  const tagJpegBase64 = (tc.toDataURL("image/jpeg", 0.85).split(",")[1] ?? "");

  bmp.close();
  src.close();
  return { original, cutout, tagJpegBase64, candidates, previewUrl: URL.createObjectURL(cutout ?? original) };
}
