export type Pose = "idle" | "wave" | "point" | "run" | "push" | "jump" | "vibe";
export type Frame = {
  pose: Pose; /** Which way the body faces: + is screen right. */ yaw?: number;
  /** Pointing direction, y up. */ dirX: number; dirY: number;
  /** Ground speed in body units per second. */ speed: number; dt: number;
};
export type Actor = { draw: (f: Frame) => void; dispose: () => void };

/**
 * The guide, filmed: the robot of blender/robot, recorded in advance on transparency, so it keeps every detail without any
 * live 3D and costs one small picture at a time.
 */
type Clip = "idle" | "wave" | "vibe" | "left" | "right" | "down" | "jump" | "pushr" | "pushl" | "runr" | "runl";
/** Frames, frames per second, and where the trimmed picture sits in the 480 px square it was filmed in. */
const REEL: Record<Clip, [n: number, fps: number, x: number, y: number, w: number, h: number]> = {
  idle: [75, 30, 154, 26, 171, 431],
  wave: [89, 60, 164, 27, 224, 431],
  vibe: [86, 60, 110, 31, 249, 427],
  left: [75, 60, 59, 29, 268, 429],
  right: [75, 60, 153, 26, 268, 434],
  down: [75, 60, 127, 27, 205, 430],
  jump: [1, 60, 103, 21, 281, 384],
  pushr: [37, 60, 82, 56, 257, 398],
  pushl: [37, 60, 139, 56, 259, 398],
  runr: [38, 60, 123, 41, 243, 421],
  runl: [38, 60, 115, 41, 241, 421],
};
const SIDE = 480;
/** Ground speed the walking loops were filmed at. */
const PACE = { push: 1.15, run: 3 };

const pick = (f: Frame): Clip => {
  switch (f.pose) {
    case "wave": case "vibe": case "jump": return f.pose;
    case "point": return f.dirY < -0.6 ? "down" : f.dirX < 0 ? "left" : "right";
    case "push": return (f.yaw ?? 0) >= 0 ? "pushr" : "pushl";
    case "run": return (f.yaw ?? 0) >= 0 ? "runr" : "runl";
    default: return "idle";
  }
};

/** Decoded frames kept at hand: enough for any two moves, about 50 MB. */
const KEEP = 170;

/**
 * Plays the filmed moves. Each move is one file holding its frames one after another (a count, their lengths, then the
 * pictures), so frames are decoded one by one, off the main thread, a few ahead of the one on show.
 */
export function makeFilmed(canvas: HTMLCanvasElement): Actor {
  const c = canvas.getContext("2d")!;
  const px = Math.min(SIDE, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 3)));
  canvas.width = canvas.height = px;
  c.imageSmoothingQuality = "high";
  const reels = new Map<Clip, Blob[]>(), asked = new Map<Clip, number>(), open = new Map<string, ImageBitmap>(), busy = new Set<string>();
  let dead = false, on: Clip | null = null, at = 0, shown = "";
  const load = (k: Clip) => {
    const tries = asked.get(k) ?? 0;
    if (reels.has(k) || tries < 0 || tries > 2) return;
    asked.set(k, -1);
    fetch(`/guide/${k}.reel`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => {
      const head = new DataView(b), n = head.getUint32(0, true), list: Blob[] = [];
      for (let i = 0, from = 4 + n * 4; i < n; i++) { const size = head.getUint32(4 + i * 4, true); list.push(new Blob([new Uint8Array(b, from, size)], { type: "image/webp" })); from += size; }
      if (!dead) reels.set(k, list);
    }).catch(() => asked.set(k, tries + 1));
  };
  /** Have frame `i` of a move and the few after it decoded. */
  const ahead = (k: Clip, i: number, more: number) => {
    const list = reels.get(k);
    if (!list) return;
    for (let d = 0; d <= more && busy.size < 4; d++) {
      const f = (i + d) % list.length, id = k + f, has = open.get(id);
      if (has) { open.delete(id); open.set(id, has); continue; } // used last, let go of last
      if (busy.has(id)) continue;
      busy.add(id);
      createImageBitmap(list[f]).then((b) => {
        if (dead) return b.close();
        open.set(id, b);
        for (const [old, bmp] of open) { if (open.size <= KEEP) break; bmp.close(); open.delete(old); }
      }).catch(() => {}).finally(() => busy.delete(id));
    }
  };
  load("idle");
  return {
    draw(f) {
      const want = pick(f);
      load(want);
      if (want !== on) {
        ahead(want, 0, 3);
        // The new move starts once its first frames are there; until then the old one goes on.
        if (open.has(`${want}0`) && (open.has(`${want}1`) || REEL[want][0] === 1)) { on = want; at = 0; }
      }
      if (!on) return;
      const [n, fps, x, y, w, h] = REEL[on], walk = f.pose === "push" ? Math.abs(f.speed) / PACE.push : f.pose === "run" ? Math.max(0.6, Math.abs(f.speed) / PACE.run) : 1;
      at += f.dt * fps * Math.min(1.9, walk);
      const i = Math.floor(at) % n, id = on + i, bmp = open.get(id);
      ahead(on, i, 6);
      if (!bmp || id === shown) return;
      shown = id;
      const k = px / SIDE;
      c.clearRect(0, 0, px, px);
      c.drawImage(bmp, x * k, y * k, w * k, h * k);
    },
    dispose() { dead = true; open.forEach((b) => b.close()); open.clear(); },
  };
}
