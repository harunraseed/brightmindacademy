"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * Shrinks a phone photo before upload (max 1800 px, JPEG ~82%). Photos of homework stay
 * readable and uploads stay fast on mobile data. Non-images are returned unchanged.
 */
export async function compressImage(file: File, maxDim = 1800, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    return blob && blob.size < file.size ? blob : file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp" ? file : (blob ?? file);
  } catch {
    return file;
  }
}

export function randomId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** Uploads straight from the browser to private storage. Storage rules check who may write where. */
export async function uploadFile(bucket: "materials" | "submissions", path: string, body: Blob, contentType: string) {
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType, upsert: false, cacheControl: "3600" });
  if (error) {
    const msg = /exceeded|too large|payload/i.test(error.message)
      ? "This file is too large."
      : /mime|type/i.test(error.message)
        ? "This file type is not allowed."
        : /row-level|unauthorized|403/i.test(error.message)
          ? "You are not allowed to upload here. Please sign in again."
          : "Upload failed. Check your internet and try again.";
    throw new Error(msg);
  }
  return path;
}

export async function removeUploaded(bucket: "materials" | "submissions", paths: string[]) {
  if (!paths.length) return;
  await createClient().storage.from(bucket).remove(paths).catch(() => undefined);
}
