import { getAdmin, sameOrigin } from "@/lib/auth";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, safeFileName } from "@/lib/media";
import { getStore } from "@/lib/store";
import { saveLocalUpload } from "@/lib/store/local";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Streams an upload to disk (local backend only), stopping as soon as it passes the size limit. */
export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await getAdmin())) return fail("Sign in again.", 401);
  if (getStore().kind !== "local") return fail("Direct uploads are off for this backend.", 400);
  const type = req.headers.get("content-type") ?? "";
  if (!Object.hasOwn(ALLOWED_UPLOAD_TYPES, type) || !req.body) return fail("That file type isn't supported.", 415);
  let n = 0;
  const capped = req.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, ctl) {
      n += chunk.byteLength;
      if (n > MAX_UPLOAD_BYTES) ctl.error(new Error("too large"));
      else ctl.enqueue(chunk);
    },
  }));
  try {
    return Response.json(await saveLocalUpload(safeFileName(new URL(req.url).searchParams.get("name") ?? "file", type), capped));
  } catch (e) {
    console.error("[upload]", e);
    return fail(n > MAX_UPLOAD_BYTES ? "The file is over 200 MB." : "The file couldn't be saved.", n > MAX_UPLOAD_BYTES ? 413 : 500);
  }
}
