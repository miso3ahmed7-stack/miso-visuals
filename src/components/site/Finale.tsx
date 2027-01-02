"use client";
import { useRef, type ReactNode } from "react";
import { makeClip, type Clip } from "./clip";
import { AIR, makeStage, picture, strike, tube, type Box, type Light, type Stage, type Tex } from "./gl";
import { clamp, damp, gsap, MOTION_OK, ScrollTrigger, tilt, useGSAP, viewHeight, whenIdle } from "./motion";
import { SIGN, type Sign } from "./sign";

const ease = (k: number) => { const x = clamp(k); return x * x * x * (x * (x * 6 - 15) + 10); };
const NEON: Light["color"] = [0.25, 1, 0.58], WARM: Light["color"] = [1, 0.8, 0.54], GREEN: Light["color"] = [0.4, 1, 0.72];
/** What the other screens show: no two the same at once, neighbours never alike. Places in public/set/reel.webp. */
const WALL = [[10, 3, 8], [0, 7], [6, 11, 5], [2, 14], [13, 4, 1], [15, 12, 9]];
/** Where things happen on the way down, 0-1: the camera is back, the house goes dark, the letters are struck between these two, the studio answers. */
const CUE = { back: 0.47, dark: 0.5, first: 0.57, last: 0.77, all: 0.81, say: 0.86 };

/**
 * The last scene, the opening in reverse. It begins inside one of the films; the camera pulls back out of the screen, past
 * a wall of them, until the name stands in front: a real sign, photographed in Blender once for each source of light
 * (blender/sign.py). The house goes dark, the playhead strikes the letters one by one, and the studio comes up behind them.
 */
export default function Finale({ brand, line, children }: { brand: string; line: string; /** What is said, and can be pressed, once the name stands. */ children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  // The sign spells this name; under any other the scene stays plain type.
  const signed = brand === "MISO_VISUALS";
  useGSAP(
    () => {
      if (!signed) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, run = el.querySelector<HTMLElement>(".finale-run")!, pin = el.querySelector<HTMLElement>(".pin")!, canvas = el.querySelector<HTMLCanvasElement>(".stage")!, copy = el.querySelector<HTMLElement>(".finale-copy")!;
        let gl: Stage | null = null, sheet: Tex | null = null, clip: Clip | null = null, parts: Record<string, Tex> = {}, live = false, gone = false, asked = false, got = 0, at = 0, t = 0, told = -1, full = 0, rest = 0;
        let sign: Sign = SIGN.wide, tall = false;
        const size = { W: 1, H: 1, view: 1, w: 1, h: 1, top: 0, k: 1, walk: 0 }, mouse = { x: 0, y: 0, tx: 0, ty: 0 }, hit = new Float32Array(12), on = new Float32Array(12);
        const measure = () => {
          const W = pin.clientWidth, H = pin.clientHeight, view = viewHeight(), w = Math.max(W, (H * sign.W) / sign.H), h = (w * sign.H) / sign.W, k = w / sign.W;
          // The name keeps its place in the view whatever is cropped.
          const top = clamp(view * (tall ? 0.45 : 0.56) - h * (tall ? 0.535 : 0.6), H - h, 0);
          const seen = (sign.sh * k * sign.D) / (sign.D + sign.SY), need = Math.max((H * 1.05) / seen, tall ? (W * 1.04) / (seen * 0.5625) : 0);
          Object.assign(size, { W, H, view, w, h, top, k, walk: (sign.D + sign.SY) * (1 - 1 / need) });
          gl?.size();
        };
        const build = () => {
          if (asked || gone) return;
          asked = true;
          tall = innerWidth / innerHeight < 0.8;
          sign = SIGN[tall ? "tall" : "wide"];
          gl = makeStage(canvas, () => { gl = null; delete el.dataset.gl; });
          if (!gl) return;
          measure();
          const load = (name: string, src: string, put: (x: Tex, b: ImageBitmap) => void) => { const x = (parts[name] = gl!.tex()); picture(src).then((b) => { if (gl?.alive) put(x, b); b.close(); if (++got === 7) el.dataset.gl = ""; }).catch(() => {}); };
          for (const layer of ["bg", "fg"]) for (const light of ["", "-wall", "-sign"]) load(layer + light, `/set/end-${tall ? "tall" : "wide"}-${layer}${light}.webp`, (x, b) => (light ? gl!.mono(x, b) : gl!.fill(x, b, b.width, b.height)));
          load("sheet", "/set/reel.webp", (x, b) => gl!.fill(x, b, b.width, b.height));
          sheet = parts.sheet;
          clip = makeClip(gl, pin, { film: "/videos/shoulders-pair.mp4", still: "/videos/shoulders-pair.webp", pair: true }, () => {});
        };
        const paint = (ms: number, dt: number) => {
          if (!gl || !clip || got < 7 || !sheet) return;
          const now = performance.now(), { W, H, view, w, h, top, k } = size, e = 1 - ease((at - 0.02) / (CUE.back - 0.02)), walk = size.walk * e, eyeX = W / 2;
          // While it is close, the camera looks at the middle of the screen it is coming out of.
          const far = sign.D + sign.SY, s0 = far / (far - walk), mid = (sign.screens[sign.screens.length >> 1][2] - sign.zc) * k * (sign.D / far), rest = top + sign.eye * h, eyeY = rest + (H / 2 - (rest - mid * s0)) * e;
          const sx = mouse.x * W * 0.008, sy = mouse.y * H * 0.006;
          // The letters are struck by the clock, not by the wheel: once the playhead has passed one it comes on as a lamp does.
          const head = clamp((at - CUE.first) / (CUE.last - CUE.first)), lights = new Float32Array(12);
          sign.letters.forEach((l, i) => {
            const go = at > CUE.first && head >= l[0] - l[2] * 0.5;
            hit[i] = go ? hit[i] + dt : 0;
            lights[i] = on[i] = damp(on[i], go ? strike(clamp(hit[i] / 0.62), 0, 0) : 0, 40, dt);
          });
          full = at > CUE.all ? full + dt : 0;
          const studio = strike(clamp(full / 1.3), 1, 2) * (0.96 + Math.sin(t * 1.7) * 0.02), flash = full > 0 ? Math.exp(-full * 3.4) : 0;
          if (full > 1.2) lights[sign.green] = (t % 1.16) < 0.68 ? 1 : 0.16; // the cursor goes on blinking: the next edit can start
          const dark = clamp((at - CUE.back) / (CUE.dark - CUE.back)), wall = (1 - 0.95 * dark) * (1 - clamp(full)) + 0.62 * clamp(full / 0.9);
          const box = clip.boxes(9 / 16)[1], base = top + sign.floor * h, span = sign.span;
          gl.begin(now, ms, {
            lights: [
              ...[-0.5, -0.17, 0.17, 0.5].map((a, i): Light => ({ kind: "beam", x: W / 2 + a * W * 0.95, y: top + h * 0.02, w: H * 0.34, h: H * 0.95, turn: a * -0.7 + Math.sin(t * 0.5 + i * 1.9) * 0.2, color: i % 3 ? GREEN : WARM, power: AIR.beam * 0.8 * strike(clamp(full / 1.6), i, 4) })),
              { kind: "pool", x: W / 2, y: base, w: w * 1.1, h: H * 0.5, color: [0.5, 1, 0.75], power: 0.75 * flash },
            ],
            spill: [{ tex: clip.tex, box, x: -9999, y: -9999, w: 1, h: 1, power: 0.011 }], // only to gather its colours: they fall on the metal and the floor
          });
          // The films first; the set is laid over them and leaves their panes open.
          const P = sign.D * k;
          sign.screens.forEach(([px, py, pz, turn], i) => {
            const m = i - (sign.screens.length >> 1), z = -py * k + walk * k;
            const sc = P / (P - z), cx = eyeX + px * k * sc, half = (sign.sw * k * sc) / 2;
            if (z > P * 0.9 || cx + half < 0 || cx - half > W) return;
            const own = WALL[(m < 0 ? i : i - 1) % WALL.length], c = own[Math.floor(t / 3.4 + i * 0.37) % own.length], still: Box = [(c % 4) / 4 + 0.001, Math.floor(c / 4) / 4 + 0.001, 0.248, 0.248];
            gl!.draw({ x: eyeX + sx * 0.5 + px * k, y: eyeY + sy * 0.5 - (pz - sign.zc) * k, z, ry: -turn, w: sign.sw * k * 1.012, h: sign.sh * k * 1.006, lens: P, eye: [eyeX + sx * 0.5, eyeY + sy * 0.5], raw: m ? sheet! : clip!.tex, fin: m ? sheet! : clip!.tex, rawBox: m ? still : box, finBox: m ? still : box, cut: -9, shade: wall * (m ? 0.82 : 1) });
          });
          const lay = (name: "bg" | "fg", s: number, mx: number, alpha: number) => gl!.lit({
            studio: parts[name], wall: parts[`${name}-wall`], sign: parts[`${name}-sign`], letters: name === "fg", crop: name === "fg" ? sign.crop : [0, 0, 1, 1],
            x: eyeX + sx * mx, y: eyeY + sy * mx + (0.5 - sign.eye) * h * s, w: w * s, h: h * s, level: name === "fg" ? [Math.max(studio, 0.34 * wall * (1 - clamp(full))), wall * 1.5] : [studio, wall * 0.5], alpha, spots: sign.spots, on: lights, green: sign.green, floor: sign.pane,
          });
          lay("bg", s0, 0.5, 1);
          gl.pour();
          const left = sign.D - walk, s1 = sign.D / Math.max(0.5, left);
          if (left > 1.9) lay("fg", s1, 1, clamp((left - 1.9) / 1.6));
          const X = (u: number) => eyeX + sx + (u - 0.5) * w, Y = (v: number) => eyeY + sy + (v - sign.eye) * h, moving = at > CUE.first && head < 1 ? 1 : 0, x = X(span[0] + (span[1] - span[0]) * head);
          gl.light([
            tube(x, Y(span[2]) - H * 0.03, x, Y(span[3]) + H * 0.05, NEON, 1.15 * moving, 32),
            { kind: "streak", x: moving ? x : X(0.5), y: Y((span[2] + span[3]) / 2), w: moving ? W * 0.8 : W * 2.2, h: H * 0.16, color: NEON, power: moving ? 0.75 : flash * 1.3 },
          ]);
          gl.dust({ x: W / 2, y: view * 0.5, w: W * 0.7, h: view * 0.55, power: AIR.dust * (0.35 + 0.65 * clamp(full)) * (1 - e), shift: at * 1.2, n: 150 });
        };
        const tick = (_: number, ms: number) => {
          if (!live || document.hidden) return;
          const dt = Math.min(0.05, ms / 1000), to = clamp((scrollY - st.start) / Math.max(1, st.end - st.start));
          t += dt;
          at = Math.abs(to - at) > 0.6 ? to : damp(at, to, 7, dt);
          mouse.x = damp(mouse.x, mouse.tx + tilt.x, 3, dt);
          mouse.y = damp(mouse.y, mouse.ty + tilt.y, 3, dt);
          clip?.update();
          // Once it stands, thirty pictures a second are all there is to see.
          rest += Math.min(0.3, ms / 1000);
          if (rest < 0.03 && Math.abs(to - at) < 1e-4 && (full > 3 || at < CUE.first) && Math.abs(mouse.x - mouse.tx - tilt.x) < 0.03) return;
          paint(ms, rest);
          rest = 0;
          const c = ease((at - CUE.say) / 0.1);
          if (c === told) return;
          told = c;
          copy.style.opacity = c.toFixed(3);
          copy.style.visibility = c > 0 ? "visible" : "hidden";
          copy.style.transform = c < 1 ? `perspective(900px) translate3d(0,${((1 - c) * 46).toFixed(1)}px,0) rotateX(${((1 - c) * -50).toFixed(1)}deg)` : "none";
        };
        const watch = (e: PointerEvent) => { if (e.pointerType === "mouse") { mouse.tx = (e.clientX / innerWidth) * 2 - 1; mouse.ty = (e.clientY / innerHeight) * 2 - 1; } };
        const st = ScrollTrigger.create({ trigger: run, start: "top top", end: "bottom bottom", onRefresh: measure });
        const early = ScrollTrigger.create({ trigger: run, start: "top 260%", once: true, onEnter: () => whenIdle(build) });
        const see = ScrollTrigger.create({ trigger: run, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; if (live) clip?.play(); else { clip?.pause(); clip?.free(); } } });
        pin.addEventListener("pointermove", watch, { passive: true });
        gsap.ticker.add(tick);
        return () => {
          gone = true;
          gsap.ticker.remove(tick);
          pin.removeEventListener("pointermove", watch);
          [st, early, see].forEach((x) => x.kill());
          clip?.dispose();
          gl?.dispose();
          parts = {};
          copy.removeAttribute("style");
        };
      });
    },
    { scope: root, dependencies: [signed] },
  );
  const words = brand.split("_");
  return (
    <section ref={root} id="end" data-scene="end" className="finale" aria-labelledby="end-title">
      <div className="finale-run">
        <div className="pin">
          <canvas className="stage" aria-hidden="true" />
          <h2 id="end-title" aria-label={brand}>{words[0]}{words.length > 1 && <><b>_</b>{words.slice(1).join("_")}</>}</h2>
          <div className="finale-copy"><p>{line}</p>{children}</div>
        </div>
      </div>
    </section>
  );
}
