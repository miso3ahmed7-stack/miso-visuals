import "server-only";
import { randomUUID } from "node:crypto";
import { createWriteStream, promises as fs } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { localConfig } from "../config";
import { DEFAULT_COMPARISONS, DEFAULT_PROJECTS, mergeSettings } from "../defaults";
import type { CollectionItem, CollectionName, MediaItem, SiteContent, SiteSettings } from "../types";
import type { ContentStore, ItemInput } from "./types";

/**
 * File-based store for self-hosting and local development.
 * Content lives in <CONTENT_DIR>/content.json; uploads in <CONTENT_DIR>/uploads
 * and are served by the /media/[...path] route. Requires a writable, persistent
 * filesystem (a VPS or `next start` on your own machine — not serverless hosts).
 */

let queue: Promise<unknown> = Promise.resolve();
/** Serialise writes so concurrent saves never interleave. */
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

function cfg() {
  const c = localConfig();
  if (!c) throw new Error("Local store is not configured (ADMIN_PASSWORD / ADMIN_SESSION_SECRET).");
  return c;
}

async function read(): Promise<SiteContent> {
  const { file } = cfg();
  try {
    const raw = JSON.parse(await fs.readFile(file, "utf8")) as Partial<SiteContent>;
    return {
      settings: mergeSettings(raw.settings),
      projects: Array.isArray(raw.projects) ? raw.projects : [],
      comparisons: Array.isArray(raw.comparisons) ? raw.comparisons : [],
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    // First run: seed with the owner-supplied defaults.
    return {
      settings: mergeSettings(null),
      projects: structuredClone(DEFAULT_PROJECTS),
      comparisons: structuredClone(DEFAULT_COMPARISONS),
    };
  }
}

async function write(content: SiteContent) {
  const { file, dir } = cfg();
  await fs.mkdir(dir, { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(content, null, 2), "utf8");
  await fs.rename(tmp, file);
}

const sortByOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};
export function mimeFor(name: string) {
  return MIME[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
}

export const localStore: ContentStore = {
  kind: "local",
  writable: true,

  async getSettings() {
    return (await read()).settings;
  },

  saveSettings(settings: SiteSettings) {
    return exclusive(async () => {
      const c = await read();
      c.settings = mergeSettings(settings);
      await write(c);
    });
  },

  async list<C extends CollectionName>(collection: C, opts?: { includeUnpublished?: boolean }) {
    const items = (await read())[collection] as CollectionItem<C>[];
    return items.filter((i) => opts?.includeUnpublished || i.published).sort(sortByOrder);
  },

  async get<C extends CollectionName>(collection: C, id: string) {
    const items = (await read())[collection] as CollectionItem<C>[];
    return items.find((i) => i.id === id) ?? null;
  },

  create<C extends CollectionName>(collection: C, input: ItemInput<C>) {
    return exclusive(async () => {
      const c = await read();
      const items = c[collection] as CollectionItem<C>[];
      const now = new Date().toISOString();
      const order = items.length ? Math.max(...items.map((i) => i.order)) + 1 : 0;
      const item = { ...input, order, id: randomUUID(), createdAt: now, updatedAt: now } as CollectionItem<C>;
      items.push(item);
      await write(c);
      return item;
    });
  },

  update<C extends CollectionName>(collection: C, id: string, input: Partial<ItemInput<C>>) {
    return exclusive(async () => {
      const c = await read();
      const items = c[collection] as CollectionItem<C>[];
      const idx = items.findIndex((i) => i.id === id);
      if (idx === -1) throw new Error("Item not found.");
      const updated = { ...items[idx], ...input, id, updatedAt: new Date().toISOString() } as CollectionItem<C>;
      items[idx] = updated;
      await write(c);
      return updated;
    });
  },

  remove(collection: CollectionName, id: string) {
    return exclusive(async () => {
      const c = await read();
      const before = c[collection].length;
      (c[collection] as { id: string }[]) = c[collection].filter((i) => i.id !== id);
      if (c[collection].length === before) throw new Error("Item not found.");
      await write(c);
    });
  },

  reorder(collection: CollectionName, ids: string[]) {
    return exclusive(async () => {
      const c = await read();
      const pos = new Map(ids.map((id, i) => [id, i]));
      for (const item of c[collection]) {
        const p = pos.get(item.id);
        if (p !== undefined) item.order = p;
      }
      await write(c);
    });
  },

  async listMedia() {
    const { uploadsDir } = cfg();
    const out: MediaItem[] = [];
    async function walk(dir: string) {
      let entries: import("node:fs").Dirent[];
      try {
        entries = await fs.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) await walk(full);
        else if (e.isFile() && !e.name.startsWith(".")) {
          const st = await fs.stat(full);
          const key = path.relative(uploadsDir, full).split(path.sep).join("/");
          out.push({
            key,
            url: `/media/${key}`,
            name: e.name.replace(/^[a-z0-9]{8}-/, ""),
            size: st.size,
            contentType: mimeFor(e.name),
            createdAt: st.mtime.toISOString(),
          });
        }
      }
    }
    await walk(uploadsDir);
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async deleteMedia(key: string) {
    const full = resolveUploadPath(key);
    if (!full) throw new Error("Invalid media key.");
    await fs.unlink(full);
  },
};

/** Resolve a media key to an absolute path inside the uploads dir, rejecting traversal. */
export function resolveUploadPath(key: string) {
  const { uploadsDir } = cfg();
  const full = path.resolve(uploadsDir, key);
  if (!full.startsWith(uploadsDir + path.sep)) return null;
  return full;
}

export async function saveLocalUpload(fileName: string, data: ReadableStream<Uint8Array> | Buffer) {
  const { uploadsDir } = cfg();
  const month = new Date().toISOString().slice(0, 7);
  const dir = path.join(uploadsDir, month);
  await fs.mkdir(dir, { recursive: true });
  const name = `${randomUUID().replace(/-/g, "").slice(0, 8)}-${fileName}`;
  const full = path.join(dir, name);
  try {
    if (Buffer.isBuffer(data)) {
      await fs.writeFile(full, data);
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await pipeline(Readable.fromWeb(data as any), createWriteStream(full));
    }
  } catch (err) {
    await fs.unlink(full).catch(() => {});
    throw err;
  }
  return { key: `${month}/${name}`, url: `/media/${month}/${name}` };
}
