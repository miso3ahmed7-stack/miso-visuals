import { pairOf, parseVideo } from "@/lib/media";
import type { Project } from "@/lib/types";
import { limits, picture, type Box, type Stage, type Tex } from "./gl";

/** On a metered or very slow connection the stills do the work and no video is fetched. */
export const spare = () => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || /2g/.test(c.effectiveType ?? ""));
};

/** Pictures go to the graphics chip one per frame, so several arriving together never hold up a scroll. */
const line: (() => void)[] = [];
const next_ = () => { line.shift()?.(); if (line.length) requestAnimationFrame(next_); };
const inTurn = (f: () => void) => { if (line.push(f) === 1) requestAnimationFrame(next_); };

export type ClipSource = {
  /** A video with the raw take in its left half and the finished edit in its right half, or just the finished edit. */
  film: string; still: string; pair: boolean;
};

/** What there is to show of a project: one file with the raw take beside the finished edit when there is one. */
export const sourceOf = (p: Project): ClipSource | null => {
  const v = parseVideo(p.videoUrl), pair = pairOf(p.videoUrl), still = p.coverUrl || p.posterUrl;
  if (pair) return { film: `${pair}.mp4`, still: `${pair}.webp`, pair: true };
  return still ? { film: v?.kind === "file" ? v.src : "", still, pair: false } : null;
};

/**
 * One reel on a stage. Raw and finished live side by side in a single file, so they can never drift apart and a phone
 * only ever decodes one video. The file is fetched when the reel is about to be seen and let go of afterwards.
 */
export function makeClip(stage: Stage, host: HTMLElement, src: ClipSource, onStill: () => void) {
  const tex: Tex = stage.tex();
  let v: HTMLVideoElement | null = null, bmp: ImageBitmap | null = null, fresh = false, moved = false, dead = false, want = false, token = 0, cost = 0, taken = 0, last = 0;
  void picture(src.still, innerWidth < 861 && src.pair ? 1080 : undefined).then((b) => inTurn(() => { if (dead) return b.close(); bmp = b; stage.fill(tex, b, b.width, b.height); onStill(); })).catch(() => {});
  const next = () => {
    const x = v as (HTMLVideoElement & { requestVideoFrameCallback?: (f: () => void) => number }) | null, t = token;
    if (x?.requestVideoFrameCallback) x.requestVideoFrameCallback(() => { if (t !== token) return; fresh = true; next(); });
  };
  const load = () => {
    if (v || !src.film || spare() || limits.weak) return;
    v = document.createElement("video");
    Object.assign(v, { muted: true, defaultMuted: true, loop: true, playsInline: true, preload: "auto", crossOrigin: "anonymous", tabIndex: -1 });
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    v.setAttribute("aria-hidden", "true");
    v.className = "feed";
    v.src = src.film;
    host.append(v);
    token++;
    next();
    v.addEventListener("playing", () => { if (!want) v?.pause(); });
  };
  const free = () => {
    if (!v) return;
    token++;
    v.pause();
    v.removeAttribute("src");
    v.load();
    v.remove();
    v = null;
  };
  const half: [Box, Box] = src.pair ? [[0.001, 0, 0.498, 1], [0.501, 0, 0.498, 1]] : [[0, 0, 1, 1], [0, 0, 1, 1]];
  return {
    tex, load, free,
    get at() { return v && v.duration ? v.currentTime / v.duration : 0; },
    get playing() { return !!v && !v.paused; },
    play() { want = true; load(); if (v?.paused) v.play().catch(() => {}); },
    pause() { want = false; if (v && !v.paused) v.pause(); },
    /** Back to the still, ready for the next time round. */
    rewind() { if (!moved) return; moved = false; if (v) v.currentTime = 0; if (bmp) stage.fill(tex, bmp, bmp.width, bmp.height); },
    /** Take the newest frame, if there is one. Says whether the picture changed. */
    update() {
      if (!v || v.paused || v.readyState < 2 || (!fresh && "requestVideoFrameCallback" in v)) return false;
      if (limits.weak) { free(); return false; }
      // Copying a frame should take next to nothing. Where it does not, take fewer of them, and in the end none.
      const now = performance.now();
      if (cost > 9 && now - last < 90) return false;
      last = now;
      fresh = false;
      moved = true;
      stage.fill(tex, v, v.videoWidth, v.videoHeight);
      cost += (performance.now() - now - cost) * 0.3;
      if (++taken > 5 && cost > 45) limits.weak = true;
      return true;
    },
    /** The parts of the texture that fill a frame of this shape, raw and finished. */
    boxes(shape: number): [Box, Box] {
      const w = (tex.w || 1) * half[0][2], h = tex.h || 1, k = w / h / shape;
      return half.map(([x, y, bw, bh]) => (k > 1 ? [x + (bw * (1 - 1 / k)) / 2, y, bw / k, bh] : [x, y + (bh * (1 - k)) / 2, bw, bh * k])) as [Box, Box];
    },
    dispose() { dead = true; free(); bmp?.close(); },
  };
}
export type Clip = ReturnType<typeof makeClip>;
