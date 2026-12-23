"use client";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from "@/lib/media";

function put(method: string, url: string, file: File, headers: Record<string, string>, onProgress: (p: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open(method, url);
    Object.entries(headers).forEach(([k, v]) => x.setRequestHeader(k, v));
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onerror = () => reject(new Error("The connection dropped. Nothing was uploaded."));
    x.onload = () => {
      if (x.status < 300) return resolve(x.responseText);
      let msg = "";
      try { const j = JSON.parse(x.responseText); msg = j.error || j.message; } catch {}
      reject(new Error(msg || `Upload failed (${x.status}).`));
    };
    x.send(file);
  });
}

/** Resolves with the public URL only once the storage backend has confirmed the file. */
export async function uploadFile(file: File, onProgress: (p: number) => void): Promise<string> {
  if (!ALLOWED_UPLOAD_TYPES[file.type]) throw new Error("Use JPG, PNG, WebP, AVIF, GIF, MP4, WebM or MOV.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("The file is over 200 MB. Export a smaller version.");
  const res = await fetch("/api/admin/media/sign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, type: file.type, size: file.size }) });
  const sign = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(sign.error || "Upload refused.");
  if (sign.uploadUrl) {
    await put("PUT", sign.uploadUrl, file, { "Content-Type": file.type, "x-upsert": "false" }, onProgress);
    return sign.url;
  }
  return JSON.parse(await put("POST", `/api/admin/media?name=${encodeURIComponent(file.name)}`, file, { "Content-Type": file.type }, onProgress)).url;
}
