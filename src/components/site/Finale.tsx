"use client";
import { useRef, type ReactNode } from "react";
import { AIR, makeStage, picture, strike, type Light, type Stage, type Tex } from "./gl";
import { clamp, damp, gsap, MOTION_OK, ScrollTrigger, useGSAP, viewHeight, whenIdle } from "./motion";
import { backdrop, type Backdrop } from "./set";

const ease = (k: number) => { const x = clamp(k); return x * x * (3 - 2 * x); };
const NEON: Light["color"] = [0.25, 1, 0.58], WARM: Light["color"] = [1, 0.8, 0.54], GREEN: Light["color"] = [0.4, 1, 0.72];

/**
 * The last scene. Hundreds of frames of the work fly in and become the name, each letter a window on one reel; the
 * playhead runs across and turns it to light, and the studio comes on behind it. Scrolling back takes it apart again.
 */
export default function Finale({ brand, line, children }: { brand: string; line: string; /** What is said, and can be pressed, once the name stands. */ children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, run = el.querySelector<HTMLElement>(".finale-run")!, pin = el.querySelector<HTMLElement>(".pin")!, canvas = el.querySelector<HTMLCanvasElement>(".stage")!, copy = el.querySelector<HTMLElement>(".finale-copy")!, title = el.querySelector<HTMLElement>("h2")!;
        let gl: Stage | null = null, studio: Backdrop | null = null, sheet: Tex | null = null, mask: Tex | null = null, live = false, gone = false, asked = false, at = 0, t = 0, made = "", told = -1;
        const size = { W: 1, H: 1, w: 1, h: 1, x: 0, y: 0, grid: [1, 1] as [number, number], pile: 1, phone: false }, mouse = { x: 0, y: 0, tx: 0, ty: 0 };
        /** Sets the name in its own typeface, and lays a tile on every part of the picture that has ink. */
        const compose = () => {
          const W = pin.clientWidth, H = viewHeight(), phone = W < 861 && H > W, lines = phone && brand.includes("_") ? [`${brand.split("_")[0]}_`, brand.split("_").slice(1).join("_")] : [brand];
          const key = `${W}x${Math.round(H / 60)}`;
          Object.assign(size, { W, H, phone });
          gl?.size();
          if (!gl || !mask || key === made) return;
          made = key;
          const plate = document.createElement("canvas"), c = plate.getContext("2d")!, face = getComputedStyle(title).fontFamily, px = 300, font = `800 ${px}px ${face}`;
          c.font = font;
          const wide = Math.max(...lines.map((l) => c.measureText(l).width)), lead = px * (lines.length > 1 ? 0.93 : 0.8), pad = 6;
          plate.width = Math.min(2400, Math.ceil(wide + pad * 2));
          plate.height = Math.ceil(lead * lines.length + px * 0.06);
          const f = (plate.width - pad * 2) / wide;
          lines.forEach((l, i) => {
            c.setTransform(f, 0, 0, 1, pad, 0);
            c.font = font;
            // The line under the name is the site's green; the rest is light.
            let x = 0;
            for (const part of l.split(/(_)/)) { c.fillStyle = part === "_" ? "#1fff7a" : "#f2fff8"; c.fillText(part, x, lead * i + px * 0.735); x += c.measureText(part).width; }
          });
          const w = phone ? W * 0.9 : Math.min(W * 0.84, H * 1.9), h = (w * plate.height) / plate.width, tile = phone ? 11 : Math.max(13, w / 92), nx = Math.round(w / tile), ny = Math.max(4, Math.round(h / (tile * 1.15)));
          const ink = c.getImageData(0, 0, plate.width, plate.height).data, out: number[][] = [], pile = phone ? 7 : 12;
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
            let hit = false;
            for (let b = 0; b <= 4 && !hit; b++) for (let a = 0; a <= 4 && !hit; a++) hit = ink[(Math.min(plate.height - 1, Math.floor(((j + b / 4) / ny) * plate.height)) * plate.width + Math.min(plate.width - 1, Math.floor(((i + a / 4) / nx) * plate.width))) * 4 + 3] > 20;
            if (!hit) continue;
            const s = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1, row = lines.length > 1 && j >= ny / 2 ? 7 : 0;
            out.push([(i + 0.5) / nx, (j + 0.5) / ny, s, (Math.floor(((i + 0.5) / nx) * pile) + row) % 16]);
          }
          // The far ones first, so those in front cover them.
          const deep = (s: number) => { const x = Math.sin(s * 91.7 * 127.1) * 43758.5453; return x - Math.floor(x); };
          out.sort((a, b) => deep(a[2]) - deep(b[2]));
          gl.tiles(new Float32Array(out.flat()));
          gl.fill(mask, plate, plate.width, plate.height);
          Object.assign(size, { w, h, x: W / 2, y: H * (phone ? 0.4 : 0.43), grid: [nx, ny], pile });
        };
        const build = () => {
          if (asked || gone) return;
          asked = true;
          gl = makeStage(canvas, () => { gl = null; delete el.dataset.gl; });
          if (!gl) return;
          sheet = gl.tex();
          mask = gl.tex();
          studio = backdrop(gl, "hall");
          const to = sheet;
          picture("/set/reel.webp").then((b) => { if (gl?.alive) gl.fill(to, b, b.width, b.height); b.close(); }).catch(() => {});
          void document.fonts.ready.then(() => { if (gone || !gl) return; compose(); el.dataset.gl = ""; });
        };
        const paint = (ms: number) => {
          if (!gl || !sheet || !mask || !made) return;
          const now = performance.now(), { W, H, w, h, grid, pile, phone } = size, x = size.x + mouse.x * 10, y = size.y + mouse.y * 7;
          const k = clamp((at + 0.1) / 0.68), cut = clamp((at - 0.6) / 0.2) * 1.12, lit = clamp((at - 0.7) / 0.16), floor = y + h / 2 + (phone ? 10 : 16), flash = Math.exp(-(((at - 0.8) / 0.035) ** 2));
          const sway = Math.sin(t * 0.31) * 0.06, span = Math.max(w, H * 0.8);
          gl.begin(now, ms, { lights: [
            ...[-0.56, -0.2, 0.2, 0.56].map((a, i): Light => ({ kind: "beam", x: W / 2 + a * W * (phone ? 1.1 : 0.85), y: -H * 0.07, w: H * 0.5, h: H * 1.25, turn: a * -0.9 + sway * (i % 2 ? 1 : -1), color: i % 3 ? GREEN : WARM, power: AIR.beam * 1.15 * strike(lit, i, 4) })),
            { kind: "pool", x, y, w: w * 1.5, h: h * (phone ? 2.6 : 4.4), color: [0.2, 0.9, 0.52], power: 0.3 * lit + 0.5 * flash },
            { kind: "pool", x: W / 2, y: floor + H * 0.07, w: span * 1.7, h: H * 0.34, color: [0.3, 1, 0.64], power: AIR.pool * (0.6 * lit + flash) },
          ] });
          studio?.draw(W / 2 - mouse.x * 16, H * 0.46, H * (phone ? 0.5 : 0.62), strike(lit, 1, 3) * 0.95 + flash * 0.2, phone ? 1.1 : 1.3);
          gl.pour();
          const one = { sheet, mask, x, y, w, h, grid, pile, card: phone ? 92 : 150, k, cut, glow: 1 };
          if (k > 0.9) gl.name({ ...one, floor, mirror: 0.42 * clamp((k - 0.9) * 10) });
          gl.name(one);
          const edge = x - w / 2 + w * Math.min(1.04, cut), on = cut > 0 && cut < 1.1 ? 1 : 0;
          gl.light([
            { kind: "tube", x: edge, y, w: h * 1.5, h: 30, turn: Math.PI / 2, color: NEON, power: 1.2 * on },
            { kind: "streak", x: on ? edge : x, y, w: on ? w * 0.9 : W * 2, h: h * 1.1, color: NEON, power: on ? 0.8 : flash * 1.2 },
            { kind: "ring", x: W / 2, y: floor + H * 0.1, w: span * 1.16, h: H * 0.17, color: NEON, power: AIR.ring * strike(lit, 2, 4) },
          ]);
          gl.dust({ x: W / 2, y, w: W * 0.7, h: H * 0.6, power: AIR.dust * (0.5 + 0.7 * lit), shift: at * 1.5, n: 170 });
        };
        const tick = (_: number, ms: number) => {
          if (!live || document.hidden) return;
          const dt = Math.min(0.05, ms / 1000), to = clamp((scrollY - st.start) / Math.max(1, st.end - st.start), -0.3, 1);
          t += dt;
          at = Math.abs(to - at) > 0.6 ? to : damp(at, to, 8, dt);
          mouse.x = damp(mouse.x, mouse.tx, 3, dt);
          mouse.y = damp(mouse.y, mouse.ty, 3, dt);
          paint(ms);
          const c = ease((at - 0.82) / 0.13);
          if (c === told) return;
          told = c;
          copy.style.opacity = c.toFixed(3);
          copy.style.visibility = c > 0 ? "visible" : "hidden";
          copy.style.transform = c < 1 ? `perspective(900px) translate3d(0,${((1 - c) * 46).toFixed(1)}px,0) rotateX(${((1 - c) * -50).toFixed(1)}deg)` : "none";
        };
        const watch = (e: PointerEvent) => { if (e.pointerType === "mouse") { mouse.tx = (e.clientX / innerWidth) * 2 - 1; mouse.ty = (e.clientY / innerHeight) * 2 - 1; } };
        const st = ScrollTrigger.create({ trigger: run, start: "top top", end: "bottom bottom", onRefresh: compose });
        const early = ScrollTrigger.create({ trigger: run, start: "top 260%", once: true, onEnter: () => whenIdle(build) });
        const see = ScrollTrigger.create({ trigger: run, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; } });
        pin.addEventListener("pointermove", watch, { passive: true });
        gsap.ticker.add(tick);
        return () => {
          gone = true;
          gsap.ticker.remove(tick);
          pin.removeEventListener("pointermove", watch);
          [st, early, see].forEach((x) => x.kill());
          gl?.dispose();
          copy.removeAttribute("style");
        };
      });
    },
    { scope: root, dependencies: [brand] },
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
