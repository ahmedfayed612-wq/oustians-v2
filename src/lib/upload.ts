"use client";

export type Uploaded = { key: string; width: number; height: number; blurDataUrl: string };

const SMALL = 1.5 * 1024 * 1024;
const MAX_SIDE = 2048; // the server keeps nothing larger

async function decode(file: File): Promise<{ src: CanvasImageSource; w: number; h: number; done: () => void }> {
  try {
    const b = await createImageBitmap(file);
    return { src: b, w: b.width, h: b.height, done: () => b.close() };
  } catch {
    // Safari opens iPhone HEIC photos through <img> only.
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      throw new Error("image_unreadable");
    }
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
  }
}

/**
 * Makes big photos small enough to send. Vercel refuses requests over 4.5 MB,
 * and phone photos are often larger. Small files are sent untouched.
 */
export async function shrinkImage(file: File): Promise<File> {
  if (file.size <= SMALL) return file;
  const { src, w, h, done } = await decode(file);
  try {
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("image_unreadable");
    ctx.fillStyle = "#fff"; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.9));
    if (!blob) throw new Error("image_unreadable");
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } finally {
    done();
  }
}

/** XHR upload so we can show real progress. Rejects with a stable error code. */
export async function uploadImage(original: File, kind: "post" | "story" | "event" | "cover" | "avatar", onProgress: (p: number) => void, signal?: AbortSignal) {
  const file = await shrinkImage(original);
  return new Promise<Uploaded>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response as Uploaded);
      else if (xhr.status === 413) reject(new Error("image_too_large"));
      else reject(new Error((xhr.response as { error?: string } | null)?.error ?? "unexpected"));
    };
    xhr.onerror = () => reject(new Error("network"));
    signal?.addEventListener("abort", () => xhr.abort());
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    xhr.send(fd);
  });
}
