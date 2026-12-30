"use client";
import { useRef } from "react";
import { AIR, limits, makeStage, type Stage } from "./gl";
import { gsap, isPhone, MOTION_OK, ScrollTrigger, useGSAP, viewHeight } from "./motion";

/** Two lamps crossing behind the portrait, with mist in their light. */
export default function Lamps() {
  const plate = useRef<HTMLCanvasElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const canvas = plate.current!, set = canvas.closest<HTMLElement>(".stand")!;
      let gl: Stage | null = null, live = false, t = 0, wait = 1;
      const st = ScrollTrigger.create({ trigger: set, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; }, onRefresh: () => { gl?.size(); wait = 1; } });
      const early = ScrollTrigger.create({ trigger: set, start: "top 220%", once: true, onEnter: () => { gl = makeStage(canvas, () => { gl = null; }); gl?.size(); } });
      const tick = (_: number, ms: number) => {
        if (!live || !gl || document.hidden) return;
        wait += Math.min(0.05, ms / 1000);
        if (wait < 0.032 || ((limits.weak || limits.dim) && t)) return; // mist moves at a film's pace
        t += wait;
        wait = 0;
        const W = canvas.clientWidth, H = viewHeight(), wide = isPhone() ? W * 0.85 : H * 0.8, sway = Math.sin(t * 0.32) * 0.05;
        gl.begin(performance.now(), ms);
        gl.light([
          { kind: "beam", x: W / 2 - wide * 0.62, y: -H * 0.03, w: wide * 1.1, h: H * 1.12, turn: -0.36 + sway, color: [1, 0.8, 0.54], power: AIR.beam * 1.15 },
          { kind: "beam", x: W / 2 + wide * 0.62, y: -H * 0.03, w: wide * 1.1, h: H * 1.12, turn: 0.36 + sway, color: [0.45, 1, 0.76], power: AIR.beam },
        ]);
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); st.kill(); early.kill(); gl?.dispose(); };
    });
  });
  return <canvas ref={plate} className="stage" aria-hidden="true" />;
}
