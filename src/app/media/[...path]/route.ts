import { createReadStream, promises as fs } from "node:fs";
import { Readable } from "node:stream";
import { getStore } from "@/lib/store";
import { mimeFor, resolveUploadPath } from "@/lib/store/local";

/** Serves local uploads, with Range support so Safari can play and seek video. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (getStore().kind !== "local") return new Response("Not found", { status: 404 });
  const file = resolveUploadPath((await params).path.join("/"));
  const st = file ? await fs.stat(file).catch(() => null) : null;
  if (!file || !st?.isFile()) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = {
    "Content-Type": mimeFor(file), "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff",
  };
  let start = 0, end = st.size - 1, status = 200;
  const m = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], end); } else start = Math.max(0, st.size - +m[2]);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${st.size}` } });
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${st.size}`;
  }
  headers["Content-Length"] = String(end - start + 1);
  return new Response(Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream, { status, headers });
}
