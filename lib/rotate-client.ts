"use client";
// Rotates image pixels (not just a CSS transform), so every later view, including
// phase 3 outfit layouts, gets the right orientation without extra logic.

export type Rotation = 0 | 90 | 180 | 270;

export const nextRotation = (r: Rotation): Rotation => (((r + 90) % 360) as Rotation);

export async function rotateBlob(blob: Blob, deg: Rotation, type: "image/jpeg" | "image/png"): Promise<Blob> {
  if (deg === 0) return blob;
  const bmp = await createImageBitmap(blob);
  const quarter = deg === 90 || deg === 270;
  const c = document.createElement("canvas");
  c.width = quarter ? bmp.height : bmp.width;
  c.height = quarter ? bmp.width : bmp.height;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  bmp.close();
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("Encode failed"))), type, type === "image/jpeg" ? 0.9 : undefined),
  );
}
