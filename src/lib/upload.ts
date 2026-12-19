"use client";

export type Uploaded = { key: string; width: number; height: number; blurDataUrl: string };

/** XHR upload so we can show real progress. Rejects with a stable error code. */
export function uploadImage(file: File, kind: "post" | "story" | "event" | "cover" | "avatar", onProgress: (p: number) => void, signal?: AbortSignal) {
  return new Promise<Uploaded>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response as Uploaded);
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
