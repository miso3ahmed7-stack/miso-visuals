import { getAdmin, sameOrigin } from "@/lib/auth";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, safeFileName } from "@/lib/media";
import { getStore } from "@/lib/store";
import { signSupabaseUpload } from "@/lib/store/supabase";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Checks an upload before a byte is sent. Supabase gets a signed URL; local storage posts to /api/admin/media. */
export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await getAdmin())) return fail("Sign in again.", 401);
  const b = await req.json().catch(() => null);
  if (!b || typeof b.name !== "string" || !Object.hasOwn(ALLOWED_UPLOAD_TYPES, b.type)) return fail("That file type isn't supported.", 415);
  if (!(b.size > 0 && b.size <= MAX_UPLOAD_BYTES)) return fail("The file is empty or over 200 MB.", 413);
  if (getStore().kind !== "supabase") return Response.json({});
  try {
    return Response.json(await signSupabaseUpload(safeFileName(b.name, b.type)));
  } catch (e) {
    console.error("[upload]", e);
    return fail("Storage refused the upload.", 502);
  }
}
