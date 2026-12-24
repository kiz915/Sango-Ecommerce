"use client";

import type { Photo } from "@/lib/types";
import { api } from "./client";

const MAX_SIDE = 2000;

/**
 * Makes a photo ready for the shop: at most 2000 pixels, WebP, and for cut-outs the empty edge removed, because plants are
 * drawn standing on the floor. Files that are already right are sent as they are.
 */
async function prepare(file: File): Promise<{ file: Blob; cutout: boolean }> {
  if (file.type.startsWith("video/")) return { file, cutout: false };
  let photo: ImageBitmap;
  try {
    photo = await createImageBitmap(file);
  } catch {
    throw new Error("This photo cannot be opened. Save it as JPG, PNG or WebP and try again.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(photo.width, photo.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);

  const { width, height } = canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  let clear = 0;
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 12) clear++;
      else {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  const cutout = clear > width * height * 0.05 && right >= 0;
  const trim = cutout && (left > 2 || top > 2 || right < width - 3 || bottom < height - 3);
  if (file.type === "image/webp" && scale === 1 && !trim) return { file, cutout };

  let out = canvas;
  if (trim) {
    out = document.createElement("canvas");
    out.width = right - left + 1;
    out.height = bottom - top + 1;
    out.getContext("2d")!.drawImage(canvas, -left, -top);
  }
  const encode = (type: string) => new Promise<Blob | null>((done) => out.toBlob(done, type, 0.86));
  let blob = await encode("image/webp");
  // Safari cannot write WebP and gives a large PNG instead. PNG is needed only for see-through photos.
  if (blob?.type !== "image/webp" && !cutout) blob = await encode("image/jpeg");
  if (!blob) throw new Error("This photo could not be prepared. Try a smaller one.");
  return { file: blob, cutout };
}

export async function upload(original: File): Promise<Photo> {
  try {
    const { file, cutout } = await prepare(original);
    const form = new FormData();
    form.append("file", file, "file");
    const stored = await api<{ url: string; kind: Photo["kind"] }>("/media", "POST", form);
    return { ...stored, cutout, alt: null };
  } catch (e) {
    throw new Error(`${original.name}: ${(e as Error).message}`);
  }
}

export const FILE_TYPES = "image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm";
