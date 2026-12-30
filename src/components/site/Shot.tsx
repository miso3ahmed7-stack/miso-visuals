"use client";
import { useRef } from "react";
import { clamp, damp, gsap, MOTION_OK, ScrollTrigger, useGSAP } from "./motion";

const ss = (p: number, a: number, b: number) => { const k = clamp((p - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Value of a curve given as [place, value] pairs, eased between them. */
const along = (p: number, keys: [number, number][]) => {
  for (let i = 1; i < keys.length; i++) if (p < keys[i][0]) return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * ss(p, keys[i - 1][0], keys[i][0]);
  return p < keys[0][0] ? keys[0][1] : keys[keys.length - 1][1];
};
const STRIPS = 5;

/**
 * One real shot made in front of the viewer, a stage of the process at a time: a drawing, a storyboard, the raw take cut
 * together, its graphics as separate layers in space, and the finished frame. The layers are taken from the edit itself
 * (public/shot). `progress` is read from the section it stands in.
 */
export default function Shot({ steps }: { steps: number }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, set = el.closest<HTMLElement>(".process")!, rig = el.querySelector<HTMLElement>(".rig")!;
        const get = (s: string) => el.querySelector<HTMLElement>(s)!;
        const boards = [...el.querySelectorAll<HTMLElement>(".board")], strips = [...el.querySelectorAll<HTMLElement>(".strip")];
        const part = { plate: get(".plate"), ring: get(".l-ring"), man: get(".man"), title: get(".l-title"), card: get(".l-card"), fin: get(".fin"), glow: get(".shot-glow") };
        let live = false, at = 0, t = 0, u = 1;
        const st = ScrollTrigger.create({ trigger: set, start: "top 60%", end: "bottom bottom", onRefresh: () => { u = rig.offsetWidth / 200; } });
        const see = ScrollTrigger.create({ trigger: set, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; } });
        const put = (e: HTMLElement, a: number, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => {
          e.style.visibility = a > 0.004 ? "visible" : "hidden";
          if (a <= 0.004) return;
          e.style.opacity = a.toFixed(3);
          e.style.transform = `translate3d(${(x * u).toFixed(1)}px,${(y * u).toFixed(1)}px,${(z * u).toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
        };
        const tick = (_: number, ms: number) => {
          if (!live || document.hidden) return;
          const dt = Math.min(0.05, ms / 1000);
          t += dt;
          // The first part of the run is the arrival; after that the five stages keep step with the timeline.
          const lead = (innerHeight * 0.6) / (st.end - st.start), to = st.progress < lead ? st.progress / lead - 1 : ((st.progress - lead) / (1 - lead)) * steps;
          at = Math.abs(to - at) > 2 ? to : damp(at, to, 8, dt);
          const p = (at * 5) / steps, come = ss(p, -1, 0.15);
          const yaw = along(p, [[-1, -70], [0.15, -24], [1, -10], [1.6, 9], [2.1, -16], [2.9, -8], [3.35, -40], [3.95, 34], [4.45, 0], [5, 0]]) + Math.sin(t * 0.7) * 2.4;
          const tilt = along(p, [[-1, 30], [0.2, 9], [2, 5], [3.3, 11], [4.4, 0]]) + Math.sin(t * 0.9 + 1) * 1.2;
          const size = along(p, [[-1, 0.7], [0.2, 1], [1.5, 0.84], [2.1, 1], [3.3, 0.86], [4, 0.86], [4.5, 1.06]]);
          rig.style.transform = `translate3d(-50%,${((1 - come) * 60).toFixed(1)}px,0) scale(${size.toFixed(3)}) rotateX(${tilt.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg)`;
          // Idea and concept: one drawing, then the story around it
          const fan = ss(p, 0.92, 1.4) * (1 - ss(p, 1.8, 2.05)), gone = 1 - ss(p, 2.2, 2.4);
          put(boards[1], fan, -150 * fan, 6, -60 * fan, 26, 0, -3 * fan);
          put(boards[2], fan, 150 * fan, 6, -60 * fan, -26, 0, 3 * fan);
          put(boards[0], come * gone, 0, 0, 26 * fan);
          // Editing: the raw take is cut together out of strips, from both sides
          const cutAway = 1 - ss(p, 2.98, 3.06);
          strips.forEach((s, i) => { const k = ss(p, 1.86 + i * 0.07, 2.2 + i * 0.07), slip = ss(p, 2.5, 2.62) * (1 - ss(p, 2.72, 2.84)) * [0, 9, -7, 11, -5][i]; put(s, clamp(k * 3) * cutAway, (1 - k) * (i % 2 ? 230 : -230) + slip, 0, 1 + (1 - k) * 90, (1 - k) * (i % 2 ? -70 : 70)); });
          // Motion: every layer of the real edit, apart in space; then they close into the finished frame
          const on = ss(p, 2.9, 2.98), out = ss(p, 3, 3.4) * (1 - ss(p, 4, 4.4)), end = ss(p, 4.3, 4.45), show = on * (1 - ss(p, 4.45, 4.5));
          put(part.plate, show, 0, 0, -95 * out);
          put(part.ring, show * ss(p, 3.02, 3.25), 0, 0, -42 * out, 0, 0, (1 - ss(p, 3, 3.5)) * -70);
          put(part.man, show, 0, 0, 2 + 8 * out);
          put(part.title, show * ss(p, 3.1, 3.3), 0, (1 - ss(p, 3.1, 3.4)) * -60, 3 + 72 * out);
          put(part.card, show * ss(p, 3.2, 3.4), (1 - ss(p, 3.2, 3.5)) * 80, 0, 4 + 108 * out);
          put(part.fin, end, 0, 0, 5);
          part.glow.style.opacity = (end * 0.9 + out * 0.3).toFixed(3);
        };
        gsap.ticker.add(tick);
        return () => { gsap.ticker.remove(tick); st.kill(); see.kill(); };
      });
    },
    { scope: root, dependencies: [steps] },
  );
  /* eslint-disable @next/next/no-img-element */
  const img = (c: string, f: string) => <img className={c} src={`/shot/${f}.webp`} alt="" loading="lazy" decoding="async" />;
  return (
    <div ref={root} className="shot" aria-hidden="true">
      <span className="shot-glow" />
      <div className="rig">
        {img("board", "board-1")}{img("board", "board-2")}{img("board", "board-3")}
        {Array.from({ length: STRIPS }, (_, i) => <span key={i} className="strip" style={{ top: `${i * 20}%`, backgroundPosition: `0 ${i * 25}%` }} />)}
        {img("plate", "plate")}{img("l-ring", "ring")}{img("man", "man")}{img("l-title", "title")}{img("l-card", "card")}{img("fin", "fin")}
      </div>
    </div>
  );
}
