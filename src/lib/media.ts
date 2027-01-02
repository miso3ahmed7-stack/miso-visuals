/** Instagram URLs are pages, never video files: they are only ever embedded or linked. */
export function parseInstagram(input: string) {
  try {
    const u = new URL(input);
    if (!/^(www\.|m\.)?instagram\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/^\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]{5,40})\/?/);
    if (!m) return null;
    const kind = m[1] === "reels" ? "reel" : m[1];
    const permalink = `https://www.instagram.com/${kind}/${m[2]}/`;
    return { code: m[2], permalink, embedUrl: `${permalink}embed/` };
  } catch {
    return null;
  }
}

export type VideoSource = { kind: "file"; src: string } | { kind: "iframe"; src: string } | null;

export function parseVideo(input: string): VideoSource {
  if (!input || parseInstagram(input)) return null;
  if (input.startsWith("/")) return { kind: "file", src: input };
  try {
    const u = new URL(input);
    const host = u.hostname.replace(/^(www|m)\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com") id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? null;
    if (id && /^[\w-]{6,20}$/.test(id)) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1` };
    const v = host.endsWith("vimeo.com") && u.pathname.match(/(\d{6,})/);
    if (v) return { kind: "iframe", src: `https://player.vimeo.com/video/${v[1]}?autoplay=1` };
    if (u.protocol === "https:" || u.protocol === "http:") return { kind: "file", src: u.toString() };
  } catch {}
  return null;
}

export const ALLOWED_UPLOAD_TYPES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov",
};
export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

/** The extension always comes from the declared (allow-listed) type, never from the client's file name. */
export function safeFileName(name: string, type: string) {
  const base = name.replace(/\.[^.]*$/, "").normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60);
  return `${base || "file"}.${ALLOWED_UPLOAD_TYPES[type]}`;
}

/** Transparent formats are treated as a cut-out that can stand in the light. */
export const isCutout = (url: string) => /\.(png|webp)(\?|$)/i.test(url);

/** Both halves uploaded as real files, so they can play in sync behind one divider. */
export const hasSplit = (c: { beforeVideoUrl: string; afterVideoUrl: string }) =>
  parseVideo(c.beforeVideoUrl)?.kind === "file" && parseVideo(c.afterVideoUrl)?.kind === "file";

/** Opens a WhatsApp chat with the owner, with the first message already typed. */
export const whatsappUrl = (c: { phoneIntl: string; whatsappText: string }, text = c.whatsappText) =>
  `https://wa.me/${c.phoneIntl.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** Built-in edits also come as one light file with the raw take on the left and the finished edit on the right. */
export const pairOf = (after: string) => { const m = after.match(/^(\/videos\/[\w-]+)-after\.mp4$/); return m && `${m[1]}-pair`; };

/** The name under which the timeline of a built-in edit is kept (public/cuts). */
export const cutsOf = (after: string) => after.match(/^\/videos\/([\w-]+)-after\.mp4$/)?.[1] ?? null;

export const playable = (p: { videoUrl: string; instagramUrl: string }) => !!parseVideo(p.videoUrl) || !!parseInstagram(p.instagramUrl);

/** The name of a film's own page: /film/<slug>. */
export const filmSlug = (p: { id: string; title: string }) => p.title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || p.id;
