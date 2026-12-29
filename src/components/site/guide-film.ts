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
/** Frames, frames per second, columns, and where the trimmed picture sits in the 480 px square it was filmed in. */
const REEL: Record<Clip, [n: number, fps: number, cols: number, x: number, y: number, w: number, h: number]> = {
  idle: [30, 12, 9, 154, 26, 171, 431],
  wave: [35, 24, 9, 164, 27, 223, 431],
  vibe: [34, 24, 8, 110, 31, 249, 427],
  left: [30, 24, 7, 59, 27, 268, 431],
  right: [30, 24, 7, 153, 26, 268, 434],
  down: [30, 24, 8, 127, 27, 205, 430],
  jump: [1, 24, 2, 99, 21, 282, 384],
  pushr: [15, 24, 5, 85, 56, 254, 397],
  pushl: [15, 24, 5, 139, 56, 259, 398],
  runr: [15, 24, 6, 128, 41, 232, 421],
  runl: [15, 24, 6, 114, 42, 241, 420],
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

export function makeFilmed(canvas: HTMLCanvasElement): Actor {
  const c = canvas.getContext("2d")!;
  const px = Math.min(SIDE, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 3)));
  canvas.width = canvas.height = px;
  c.imageSmoothingQuality = "high";
  const open = new Map<Clip, ImageBitmap>(), asked = new Map<Clip, number>();
  let dead = false, on: Clip | null = null, at = 0, shown = "";
  const load = (k: Clip) => {
    const tries = asked.get(k) ?? 0;
    if (open.has(k) || tries < 0 || tries > 2) return;
    asked.set(k, -1);
    fetch(`/guide/${k}.webp`).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => createImageBitmap(b)).then((b) => {
      if (dead) return b.close();
      open.set(k, b);
      // Only a few sheets stay decoded; the files themselves are in the browser's cache.
      for (const [old, bmp] of open) if (open.size > 4 && old !== k && old !== on && old !== "idle") { bmp.close(); open.delete(old); asked.set(old, 0); }
      asked.set(k, 0);
    }).catch(() => asked.set(k, tries + 1));
  };
  load("idle");
  return {
    draw(f) {
      const want = pick(f);
      load(want);
      const next = open.has(want) ? want : on && open.has(on) ? on : open.has("idle") ? "idle" : null;
      if (!next) return;
      if (next !== on) { on = next; at = 0; } else {
        const walk = f.pose === "push" ? Math.abs(f.speed) / PACE.push : f.pose === "run" ? Math.max(0.6, Math.abs(f.speed) / PACE.run) : 1;
        at += f.dt * REEL[next][1] * Math.min(1.9, walk);
      }
      const [n, , cols, x, y, w, h] = REEL[next], i = Math.floor(at) % n, id = next + i;
      if (id === shown) return;
      shown = id;
      const k = px / SIDE;
      c.clearRect(0, 0, px, px);
      c.drawImage(open.get(next)!, (i % cols) * w, Math.floor(i / cols) * h, w, h, x * k, y * k, w * k, h * k);
    },
    dispose() { dead = true; open.forEach((b) => b.close()); open.clear(); },
  };
}
