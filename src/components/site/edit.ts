import { clamp } from "./motion";

/** From which frame to which frame, and what it is. */
export type Mark = [from: number, to: number, name: string];
/** The timeline of a finished film, read off the film itself against its raw take (blender/README.md says how). Frames count 30 to a second. */
export type Edit = {
  frames: number; cuts: number[]; /** Cuts that are made through a flash. */ flash: number[];
  titles: Mark[]; graphics: Mark[]; motion: Mark[];
  /** The frames on the sheet of stills, in order. */ stills: number[];
  /** Loudness of every frame, one digit in base 36. */ sound: string;
};
export type Reel = {
  edit: Edit; /** The shots as one long strip of pictures at the size they are drawn in, in tiles, made when they are first needed. */ film?: { px: number; h: number; d: number; tiles: HTMLCanvasElement[] };
  sheet: HTMLImageElement | null;
  /** First and last frame of every shot, and its stills: the frame each shows and its place on the sheet. */ shots: { a: number; b: number; stills: [frame: number, cell: number][] }[];
  levels: Uint8Array;
};
export const FPS = 30;

const shelf = new Map<string, Promise<Reel | null>>();
/** Fetched when a film is opened or is about to be; films that came without one simply have a plain bar. */
export const loadEdit = (slug: string | null): Promise<Reel | null> => {
  if (!slug) return Promise.resolve(null);
  let all = shelf.get(slug);
  if (!all) {
    all = Promise.all([
      fetch(`/cuts/${slug}.json`).then((r) => (r.ok ? (r.json() as Promise<Edit>) : Promise.reject(r.status))),
      new Promise<HTMLImageElement | null>((done) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}).then(() => done(i)) : done(i)); i.onerror = () => done(null); i.src = `/cuts/${slug}.webp`; }),
    ]).then(([edit, sheet]) => {
      const ends = [0, ...edit.cuts, edit.frames], cells = edit.stills.map((f, i) => [f, i] as [number, number]);
      return { edit, sheet, shots: ends.slice(0, -1).map((a, i) => ({ a, b: ends[i + 1], stills: cells.filter(([f]) => f >= a && f < ends[i + 1]) })), levels: Uint8Array.from(edit.sound, (c) => parseInt(c, 36)) };
    }).catch(() => { shelf.delete(slug); return null; });
    shelf.set(slug, all);
  }
  return all;
};

/** One still on the sheet, and how many stand in a row. */
const SW = 98, SH = 108, COLS = 20;
type Lane = [y: number, h: number];
type Look = { total: number; ruler: number; titles: Lane; graphics: Lane; motion: Lane; shots: Lane; sound: Lane; font: number };
/** Heights of the tracks in the hand and on a desk. */
export const LOOK: Record<"hand" | "desk", Look> = {
  hand: { total: 118, ruler: 13, titles: [16, 14], graphics: [32, 13], motion: [47, 6], shots: [56, 39], sound: [98, 20], font: 9.5 },
  desk: { total: 200, ruler: 18, titles: [22, 20], graphics: [45, 20], motion: [68, 20], shots: [92, 62], sound: [158, 42], font: 12 },
};
const INK = { titles: ["#6a52e6", "#f3efff"], graphics: ["#1b8a54", "#e6fff1"], motion: ["#136f78", "#defcff"] } as const;
const ease = (k: number) => 1 - (1 - k) ** 3;
/** How wide a name is in a given size, measured once. */
const wide = new Map<string, number>();
const widthOf = (c: CanvasRenderingContext2D, t: string, font: number) => { const k = font + t; let w = wide.get(k); if (w === undefined) wide.set(k, (w = c.measureText(t).width)); return w; };

const TILE = 480;
/** Draws the stills of all shots once, so that moving the strip is moving a few ready pictures. */
function develop(reel: Reel, px: number, h: number, d: number) {
  const width = reel.edit.frames * px, tw = (h * SW) / SH, tiles = Array.from({ length: Math.ceil(width / TILE) }, () => { const t = document.createElement("canvas"); t.width = Math.round(TILE * d); t.height = Math.round(h * d); return t; }), pens = tiles.map((t) => t.getContext("2d")!);
  for (const { a, b, stills } of reel.shots) {
    const x = a * px, end = b * px;
    for (let q = 0; x + q * tw < end; q++) {
      const at = x + q * tw, f = a + ((q + 0.5) * tw) / px, part = Math.min(1, (end - at) / tw);
      let best = stills[0];
      for (const m of stills) if (Math.abs(m[0] - f) < Math.abs(best[0] - f)) best = m;
      if (best) for (let t = Math.floor(at / TILE); t <= Math.floor((at + tw) / TILE) && t < tiles.length; t++) pens[t].drawImage(reel.sheet!, (best[1] % COLS) * SW, Math.floor(best[1] / COLS) * SH, SW * part, SH, (at - t * TILE) * d, 0, (tw * part + 0.5) * d, h * d);
    }
  }
  return { px, h, d, tiles };
}

/**
 * Draws the part of a timeline that is in view. `x0` is where frame 0 stands and `px` the width of one frame, `at` the frame
 * under the playhead; `age` is how long it has been up, in seconds: clips drop into their tracks, the nearest first.
 */
export function drawEdit(c: CanvasRenderingContext2D, reel: Reel | null, o: { w: number; /** Pixels of the screen to a point. */ d: number; look: Look; at: number; frames: number; px: number; x0: number; age: number; face: string; name: string }) {
  const { w, look, at, px, x0, age } = o, L = look, edit = reel?.edit, X = (f: number) => x0 + f * px, here = X(at);
  c.clearRect(0, 0, w, L.total);
  c.textBaseline = "middle";
  // The ruler
  const sec = FPS * px, every = [1, 2, 5, 10, 15, 30].find((s) => s * sec > L.font * 5.4) ?? 60;
  c.font = `500 ${L.font - 1}px ${o.face}`;
  for (let s = Math.max(0, Math.floor(-x0 / sec)); s <= o.frames / FPS && X(s * FPS) < w; s++) {
    const big = s % every === 0, x = X(s * FPS);
    c.fillStyle = big ? "rgba(238,243,239,0.55)" : "rgba(238,243,239,0.25)";
    c.fillRect(x, L.ruler - (big ? 6 : 3), 1, big ? 6 : 3);
    if (big) c.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, x + 4, L.ruler / 2);
  }
  /** How far a clip has dropped in, by how far it stands from the playhead. */
  const landed = (x: number, lane: number) => ease(clamp((age - 0.1 - lane * 0.07 - (Math.abs(x - here) / w) * 0.5) / 0.38));
  const block = (x: number, y: number, bw: number, h: number, r = 3) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, bw, h, r); else c.rect(x, y, bw, h); };
  const clip = (lane: Lane, n: number, ink: readonly [string, string], m: Mark) => {
    const x = X(m[0]), bw = (m[1] - m[0]) * px - 1.5;
    if (x > w || x + bw < 0) return;
    const k = landed(clamp(here, x, x + bw), n);
    if (!k) return;
    const [y0, h] = lane, y = y0 - (1 - k) * 14, live = at >= m[0] && at < m[1];
    c.globalAlpha = k * (live ? 1 : 0.5);
    c.fillStyle = ink[0];
    block(x, y, Math.max(2, bw), h);
    c.fill();
    if (live) { c.fillStyle = "rgba(255,255,255,0.3)"; c.fillRect(x + 2, y, Math.max(0, bw - 4), 1); }
    c.font = `600 ${L.font}px ${o.face}`;
    const long = h > 11 ? widthOf(c, m[2], L.font) : 0;
    if (long && (bw > long + 10 || bw > L.font * 7)) {
      // A name keeps to the edge of the view for as long as its clip is long.
      c.save();
      block(x, y, bw - 4, h);
      c.clip();
      c.fillStyle = ink[1];
      c.fillText(m[2], clamp(w * 0.03, x + 6, Math.max(x + 6, x + bw - long - 8)), y + h / 2 + 0.5);
      c.restore();
    }
  };
  if (edit) {
    edit.motion.forEach((m) => clip(L.motion, 2, INK.motion, m));
    edit.graphics.forEach((m) => clip(L.graphics, 1, INK.graphics, m));
    edit.titles.forEach((m) => clip(L.titles, 0, INK.titles, m));
  }
  // The shots. Once they have landed they are a few ready pictures, moved.
  const [sy, sh] = L.shots, settled = age > 1.5;
  if (reel?.sheet && (!reel.film || reel.film.px !== px || reel.film.h !== sh || reel.film.d !== o.d)) reel.film = develop(reel, px, sh, o.d);
  const film = reel?.film, lay = (from: number, to: number, y: number) => { for (let t = Math.max(0, Math.floor((Math.max(0, from) - x0) / TILE)); film && t < film.tiles.length && x0 + t * TILE < Math.min(w, to); t++) c.drawImage(film.tiles[t], x0 + t * TILE, y, TILE, sh); };
  if (settled) lay(Math.max(0, x0), X(o.frames), sy);
  for (const { a, b } of reel?.shots ?? [{ a: 0, b: o.frames }]) {
    const x = X(a), bw = (b - a) * px - 1.5;
    if (x > w || x + bw < 0) continue;
    const k = settled ? 1 : landed(clamp(here, x, x + bw), 3), live = at >= a && at < b, y = sy - (1 - k) * 14;
    if (!k) continue;
    if (!settled || !film) {
      c.save();
      c.globalAlpha = k;
      block(x, y, bw, sh);
      c.clip();
      c.fillStyle = "#17201b";
      c.fillRect(x, y, bw, sh);
      if (film) lay(x, x + bw, y); else if (!reel) { c.fillStyle = "#dfe7e2"; c.font = `600 ${L.font}px ${o.face}`; c.fillText(o.name, Math.max(x + 8, 8), y + sh / 2); }
      if (!live) { c.fillStyle = "rgba(3,5,4,0.5)"; c.fillRect(x, y, bw, sh); }
      c.restore();
    } else {
      if (!live) { c.fillStyle = "rgba(3,5,4,0.5)"; c.fillRect(x, y, bw, sh); }
      c.fillStyle = "#060908";
      c.fillRect(x + bw, y, 1.5, sh);
    }
    if (live) { c.globalAlpha = k; c.strokeStyle = "#1fff7a"; c.lineWidth = 1.5; block(x + 0.75, y + 0.75, bw - 1.5, sh - 1.5); c.stroke(); }
    c.globalAlpha = 1;
  }
  // Where a cut goes through a flash there is a transition on it
  for (const f of edit?.flash ?? []) {
    const x = X(f - 4), bw = Math.max(5, 8 * px), k = landed(x, 3), h = Math.min(12, sh * 0.26);
    if (x > w || x + bw < 0 || k < 1) continue;
    c.fillStyle = "rgba(240,246,242,0.7)";
    block(x, sy + sh - h, bw, h, 2);
    c.fill();
    c.strokeStyle = "#131a16";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x + 1, sy + sh - 1);
    c.lineTo(x + bw - 1, sy + sh - h + 1);
    c.stroke();
  }
  // The sound
  const [ay, ah] = L.sound, step = Math.max(1, Math.ceil(2.1 / px)), bar = Math.max(1, step * px * 0.58), mid = ay + ah / 2, rise = ease(clamp((age - 0.45) / 0.6));
  if (reel) {
    const from = Math.max(0, Math.floor(-x0 / px / step) * step), end = Math.min(o.frames, Math.ceil((w - x0) / px)), bars = (a: number, b: number, ink: string) => {
      c.beginPath();
      for (let f = a; f < b; f += step) {
        let l = 0;
        for (let q = f; q < f + step; q++) l = Math.max(l, reel.levels[q] ?? 0);
        const h = Math.max(1, (l / 35) * ah * rise);
        c.rect(X(f), mid - h / 2, bar, h);
      }
      c.fillStyle = ink;
      c.fill();
    };
    const now = Math.min(end, Math.max(from, Math.ceil((at + 0.01) / step) * step));
    bars(from, now, "#6dffae");
    bars(now, end, "rgba(109,255,174,0.34)");
  }
}
