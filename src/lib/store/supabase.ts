import "server-only";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseConfig } from "../config";
import { mergeSettings } from "../defaults";
import type { CollectionItem, CollectionName, MediaItem } from "../types";
import type { ContentStore } from "./types";

/**
 * All access is server-side with the service-role key; tables have RLS on with no policies,
 * so the anon key can read nothing. Items are stored as JSON plus the columns we filter on.
 */
let client: SupabaseClient | null = null;
function db() {
  const c = supabaseConfig();
  if (!c) throw new Error("Supabase is not configured.");
  client ??= createClient(c.url, c.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return { sb: client, bucket: c.bucket };
}
type Row = { id: string; data: Record<string, unknown>; published: boolean; position: number; created_at: string; updated_at: string };
const toItem = <C extends CollectionName>(r: Row) =>
  ({ ...r.data, id: r.id, published: r.published, order: r.position, createdAt: r.created_at, updatedAt: r.updated_at }) as unknown as CollectionItem<C>;
function ok<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  return res.data as NonNullable<T>;
}

export const supabaseStore: ContentStore = {
  kind: "supabase",
  writable: true,
  async getSettings() {
    const r = await db().sb.from("site_settings").select("data").eq("id", 1).maybeSingle();
    return mergeSettings((ok(r) as { data: object } | null)?.data);
  },
  async saveSettings(s) {
    ok(await db().sb.from("site_settings").upsert({ id: 1, data: s, updated_at: new Date().toISOString() }).select("id"));
  },
  async list<C extends CollectionName>(c: C, opts?: { includeUnpublished?: boolean }) {
    let q = db().sb.from(c).select("*").order("position");
    if (!opts?.includeUnpublished) q = q.eq("published", true);
    return (ok(await q) as Row[]).map(toItem<C>);
  },
  async get<C extends CollectionName>(c: C, id: string) {
    const r = ok(await db().sb.from(c).select("*").eq("id", id).maybeSingle()) as Row | null;
    return r ? toItem<C>(r) : null;
  },
  async create<C extends CollectionName>(c: C, input: object) {
    const last = ok(await db().sb.from(c).select("position").order("position", { ascending: false }).limit(1)) as { position: number }[];
    const { published, ...data } = input as { published: boolean };
    const row = { id: randomUUID(), data, published, position: (last[0]?.position ?? -1) + 1 };
    return toItem<C>(ok(await db().sb.from(c).insert(row).select("*").single()) as Row);
  },
  async update<C extends CollectionName>(c: C, id: string, input: object) {
    const cur = ok(await db().sb.from(c).select("*").eq("id", id).single()) as Row;
    const { published = cur.published, ...data } = input as { published?: boolean };
    const patch = { data: { ...cur.data, ...data }, published, updated_at: new Date().toISOString() };
    return toItem<C>(ok(await db().sb.from(c).update(patch).eq("id", id).select("*").single()) as Row);
  },
  async remove(c, id) {
    const gone = ok(await db().sb.from(c).delete().eq("id", id).select("id")) as unknown[];
    if (!gone.length) throw new Error("Item not found.");
  },
  async reorder(c, ids) {
    const res = await Promise.all(ids.map((id, position) => db().sb.from(c).update({ position }).eq("id", id).select("id")));
    res.forEach(ok);
  },
  async listMedia() {
    const { sb, bucket } = db();
    const b = sb.storage.from(bucket);
    const out: MediaItem[] = [];
    for (const m of ok(await b.list("", { limit: 200 }))) {
      if (m.id) continue; // folders have no id
      for (const f of ok(await b.list(m.name, { limit: 1000 }))) {
        if (!f.id) continue;
        const key = `${m.name}/${f.name}`;
        out.push({
          key, url: b.getPublicUrl(key).data.publicUrl, name: f.name.replace(/^[a-z0-9]{8}-/, ""),
          size: f.metadata?.size ?? 0, contentType: f.metadata?.mimetype ?? "", createdAt: f.created_at ?? "",
        });
      }
    }
    return out.sort((a, z) => z.createdAt.localeCompare(a.createdAt));
  },
  async deleteMedia(key) {
    const { sb, bucket } = db();
    if (!ok(await sb.storage.from(bucket).remove([key])).length) throw new Error("File not found.");
  },
};

/** The browser uploads straight to storage with this one-time URL, so big videos skip the server. */
export async function signSupabaseUpload(fileName: string) {
  const { sb, bucket } = db();
  const key = `${new Date().toISOString().slice(0, 7)}/${randomUUID().slice(0, 8)}-${fileName}`;
  const { signedUrl } = ok(await sb.storage.from(bucket).createSignedUploadUrl(key));
  return { uploadUrl: signedUrl, url: sb.storage.from(bucket).getPublicUrl(key).data.publicUrl };
}
