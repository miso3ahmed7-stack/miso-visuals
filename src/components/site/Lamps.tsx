"use client";
import { useRef } from "react";
import { AIR, limits, makeStage, strike, type Light, type Stage } from "./gl";
import { clamp, gsap, isPhone, MOTION_OK, ScrollTrigger, useGSAP, viewHeight, whenIdle } from "./motion";

const WARM: Light["color"] = [1, 0.8, 0.54], GREEN: Light["color"] = [0.4, 1, 0.72], NEON: Light["color"] = [0.25, 1, 0.58];
type View = { W: number; H: number; t: number; /** How far the lamps have come on, 0-1. */ on: number; phone: boolean };
type Set = { lights: Light[]; dust: { x: number; y: number; w: number; h: number; n?: number } };

const SETS: Record<string, (v: View) => Set> = {
  /** Behind the portrait: two crossing lamps and a circle of light at his back. */
  stand: ({ W, H, t, on, phone }) => {
    const wide = phone ? W * 0.85 : H * 0.8, sway = Math.sin(t * 0.32) * 0.05, r = phone ? W * 0.94 : H * 0.86;
    return {
      lights: [
        { kind: "beam", x: W / 2 - wide * 0.62, y: -H * 0.03, w: wide * 1.1, h: H * 1.12, turn: -0.36 + sway, color: WARM, power: AIR.beam * strike(on, 0, 3) },
        { kind: "beam", x: W / 2 + wide * 0.62, y: -H * 0.03, w: wide * 1.1, h: H * 1.12, turn: 0.36 + sway, color: GREEN, power: AIR.beam * strike(on, 1, 3) },
        { kind: "ring", x: W / 2, y: H * 0.52, w: r, h: r, color: NEON, power: AIR.ring * strike(on, 2, 3) },
        { kind: "pool", x: W / 2, y: H * 0.5, w: r * 1.5, h: r * 1.5, color: [0.1, 0.5, 0.3], power: 0.34 * on },
        { kind: "ring", x: W / 2, y: H * 0.93, w: wide * 1.9, h: wide * 0.3, color: NEON, power: AIR.ring * 0.5 * strike(on, 2, 3) },
      ],
      dust: { x: W / 2, y: H * 0.45, w: W * 0.6, h: H * 0.5 },
    };
  },
  /** Over the deck of cards. */
  deck: ({ W, H, t, on, phone }) => {
    const w = phone ? W * 0.9 : Math.min(W * 0.72, 1040), sway = Math.sin(t * 0.4) * 0.06;
    return {
      lights: [
        ...[-0.55, 0, 0.55].map((a, i): Light => ({ kind: "beam", x: W / 2 + a * w, y: -H * 0.06, w: w * 0.75, h: H * 1.15, turn: a * -0.5 + sway * (i - 1 || 0.6), color: i === 1 ? GREEN : WARM, power: AIR.beam * 0.85 * strike(on, i, 4) })),
        { kind: "ring", x: W / 2, y: H * (phone ? 0.88 : 0.91), w: w * 1.24, h: w * 0.2, color: NEON, power: AIR.ring * strike(on, 3, 4) },
        { kind: "pool", x: W / 2, y: H * 0.93, w: w * 1.7, h: H * 0.24, color: [0.3, 0.9, 0.6], power: AIR.pool * 0.7 * on },
      ],
      dust: { x: W / 2, y: H * 0.5, w: W * 0.6, h: H * 0.55 },
    };
  },
  /** Behind the claim and the numbers. */
  team: ({ W, H, t, on, phone }) => ({
    lights: [
      ...[-0.44, 0.44].map((a, i): Light => ({ kind: "beam", x: W * (0.5 + a), y: -H * 0.08, w: H * 0.62, h: H * 1.5, turn: a * -0.95 + Math.sin(t * 0.33 + i * 2) * 0.16, color: i ? GREEN : WARM, power: AIR.beam * 0.9 * strike(on, i, 3) })),
      { kind: "ring", x: W / 2, y: H * 0.9, w: W * (phone ? 1.5 : 0.92), h: H * 0.24, color: NEON, power: AIR.ring * 0.8 * strike(on, 2, 3) },
      { kind: "pool", x: W / 2, y: H * 0.9, w: W * 1.3, h: H * 0.34, color: [0.1, 0.62, 0.36], power: AIR.pool * on },
    ],
    dust: { x: W / 2, y: H * 0.5, w: W * 0.7, h: H * 0.6, n: 140 },
  }),
  /** On the shot that is made above the timeline. */
  shot: ({ W, H, t, on, phone }) => {
    const x = W * (phone ? 0.5 : 0.71), w = phone ? W * 0.8 : H * 0.55, sway = Math.sin(t * 0.36) * 0.07, floor = H * (phone ? 0.565 : 0.71);
    return {
      lights: [
        { kind: "beam", x: x - w * 0.7, y: -H * 0.05, w: w * 1.1, h: H * 0.9, turn: -0.42 + sway, color: WARM, power: AIR.beam * strike(on, 0, 3) },
        { kind: "beam", x: x + w * 0.7, y: -H * 0.05, w: w * 1.1, h: H * 0.9, turn: 0.42 + sway, color: GREEN, power: AIR.beam * strike(on, 1, 3) },
        { kind: "ring", x, y: floor, w: w * 1.25, h: w * 0.24, color: NEON, power: AIR.ring * strike(on, 2, 3) },
        { kind: "pool", x, y: floor, w: w * 1.7, h: w * 0.5, color: [0.3, 0.9, 0.6], power: AIR.pool * 0.7 * on },
      ],
      dust: { x, y: H * 0.36, w: W * 0.5, h: H * 0.42, n: 90 },
    };
  },
  /** The last scene: a rim of light rising behind the question. */
  finale: ({ W, H, t, on, phone }) => {
    const r = phone ? W * 2.3 : W * 1.25, up = 0.16 * (1 - on) * H, y = H * (phone ? 0.075 : 0.1) + r / 2 + up;
    return {
      lights: [
        { kind: "pool", x: W / 2, y: y - r / 2 + H * 0.06, w: W * 1.5, h: H * 0.85, color: [0.08, 0.62, 0.34], power: 0.62 * on },
        { kind: "ring", x: W / 2, y, w: r, h: r, color: NEON, power: 1.7 * on },
        ...[-0.42, -0.16, 0.16, 0.42].map((a, i): Light => ({ kind: "beam", x: W * (0.5 + a), y: y - r / 2 + a * a * H * (phone ? 0.2 : 0.55), w: W * (phone ? 0.5 : 0.24), h: H * 1.05, turn: a * -0.8 + Math.sin(t * 0.3 + i * 1.7) * 0.09, color: i % 3 ? GREEN : WARM, power: AIR.beam * 0.75 * strike(on, i, 4) })),
        { kind: "streak", x: W / 2, y: y - r / 2, w: W * 1.5, h: H * 0.3, color: NEON, power: 0.5 * on },
      ],
      dust: { x: W / 2, y: H * 0.35, w: W * 0.65, h: H * 0.5, n: 160 },
    };
  },
};

/** How much of the studio is seen behind each: little where there is text to read. */
const HALL: Record<string, number> = { deck: 0.75, team: 0.5, shot: 0.6, finale: 0.42, stand: 0.4 };

/** One drawing surface for all of them, off the page: a phone allows a handful, and these scenes are never more than two at a time. */
let desk: { canvas: HTMLCanvasElement; gl: Stage } | null | undefined;
const shared = () => {
  if (desk === undefined) {
    const canvas = document.createElement("canvas"), gl = makeStage(canvas, () => { desk = undefined; }, true);
    desk = gl ? { canvas, gl } : null;
  }
  return desk;
};

/** The light of a scene whose pictures are not on a canvas: lamps with mist in them, circles of light tube, dust. */
export default function Lamps({ set, at }: { set: keyof typeof SETS; /** The section it belongs to. */ at: string }) {
  const plate = useRef<HTMLCanvasElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const canvas = plate.current!, pen = canvas.getContext("2d")!, hall = canvas.previousElementSibling as HTMLElement, host = canvas.closest<HTMLElement>(at)!;
      let gone = false, ready = false, live = false, t = 0, wait = 1, on = 0, W = 1, F = 1;
      const measure = () => { W = canvas.clientWidth || 1; F = canvas.clientHeight || 1; canvas.width = W; canvas.height = F; wait = 1; };
      const st = ScrollTrigger.create({ trigger: host, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; if (!live) on = 0; }, onRefresh: () => measure() });
      const early = ScrollTrigger.create({ trigger: host, start: "top 220%", once: true, onEnter: () => whenIdle(() => { if (!gone) ready = !!shared(); }) });
      const tick = (_: number, ms: number) => {
        if (!live || !ready || document.hidden) return;
        wait += Math.min(0.05, ms / 1000);
        const H = viewHeight(), top = host.getBoundingClientRect().top;
        if (top < H * 0.45) on = Math.min(1, on + (Math.min(0.05, ms / 1000)) * 0.75);
        hall.style.opacity = (strike(on, 1, 2) * (HALL[set] ?? 0.6) * (isPhone() ? 0.7 : 1)).toFixed(3);
        if (wait < 0.03 || (limits.dim && t)) return; // mist moves at a film's pace
        const d = shared();
        if (!d) return;
        t += wait;
        wait = 0;
        const s = SETS[set]({ W, H, t, on, phone: isPhone() });
        d.gl.size(W, F);
        d.gl.begin(performance.now(), ms);
        if (d.gl.asking) return;
        d.gl.light(s.lights);
        d.gl.dust({ ...s.dust, power: AIR.dust * clamp(on * 1.5), shift: (-top / H) * 0.25 });
        pen.globalCompositeOperation = "copy";
        pen.drawImage(d.canvas, 0, 0, W, F);
      };
      measure();
      gsap.ticker.add(tick);
      return () => { gone = true; gsap.ticker.remove(tick); st.kill(); early.kill(); };
    });
  });
  return (
    <>
      <picture className="hall">
        <source media="(max-width: 860px)" srcSet="/set/hall-tall.webp" />
        <img src="/set/hall-wide.webp" alt="" loading="lazy" decoding="async" />
      </picture>
      <canvas ref={plate} className="stage" aria-hidden="true" />
    </>
  );
}
