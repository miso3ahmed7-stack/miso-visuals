"use client";
import { useRef } from "react";
import { clamp, damp, gsap, isPhone, MOTION_OK, ScrollTrigger, useGSAP } from "./motion";

const ss = (p: number, a: number, b: number) => { const k = clamp((p - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Value of a curve given as [place, value] pairs, eased between them. */
const along = (p: number, keys: [number, number][]) => {
  for (let i = 1; i < keys.length; i++) if (p < keys[i][0]) return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * ss(p, keys[i - 1][0], keys[i][0]);
  return p < keys[0][0] ? keys[0][1] : keys[keys.length - 1][1];
};
/** The film strip: seven real takes, which of them are thrown away, and where the kept ones close up to. The shot itself is the fourth. */
const TAKES = 7, DROP = [1, 4, 6], CLOSE = [-1.5, 0, -0.75, 0, 0, 0.75, 0], MAIN = 3;
/** Colours measured in the finished frame. */
const COLOURS = ["#763bd4", "#79e2cf", "#d074f4", "#9c1f22", "#489688"];

/**
 * One real shot made in front of the viewer, a stage of the process at a time: a drawing, a storyboard on a curve, a strip of raw takes cut
 * down to the one, its graphics as separate layers in space, and the finished frame. The layers are taken from the edit itself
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
        const boards = [...el.querySelectorAll<HTMLElement>(".board")], takes = [...el.querySelectorAll<HTMLElement>(".take-f")], chips = [...el.querySelectorAll<HTMLElement>(".chip")], laser = el.querySelector<HTMLElement>(".laser")!, way = el.querySelector<SVGElement>(".way")!, wire = way.querySelector<SVGElement>("path")!, knots = [...way.querySelectorAll<SVGElement>("circle")];
        const part = { plate: get(".plate"), ring: get(".l-ring"), man: get(".man"), title: get(".l-title"), card: get(".l-card"), raw: get(".raw"), fin: get(".fin"), glow: get(".shot-glow") };
        let live = false, at = 0, t = 0, u = 1, phone = isPhone();
        const st = ScrollTrigger.create({ trigger: set, start: "top 60%", end: "bottom bottom", onRefresh: () => { u = rig.offsetWidth / 200; phone = isPhone(); } });
        const see = ScrollTrigger.create({ trigger: set, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; if (!live) rig.querySelectorAll<HTMLElement>(":scope > *").forEach((e) => { e.style.visibility = "hidden"; }); } });
        const put = (e: HTMLElement, a: number, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => {
          e.style.visibility = a > 0.004 ? "visible" : "hidden";
          if (a <= 0.004) return;
          e.style.opacity = a.toFixed(3);
          e.style.transform = `translate3d(${(x * u).toFixed(1)}px,${(y * u).toFixed(1)}px,${(z * u).toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(3)})`;
        };
        const tick = (_: number, ms: number) => {
          if (!live || document.hidden) return;
          const dt = Math.min(0.05, ms / 1000);
          t += dt;
          // The first part of the run is the arrival; after that the five stages keep step with the timeline.
          const lead = (innerHeight * 0.6) / (st.end - st.start), to = st.progress < lead ? st.progress / lead - 1 : ((st.progress - lead) / (1 - lead)) * steps;
          at = Math.abs(to - at) > 2 ? to : damp(at, to, 8, dt);
          const p = (at * 5) / steps, come = ss(p, -1, 0.15);
          const yaw = along(p, [[-1, -70], [0.15, -24], [0.95, -8], [1.35, 16], [1.8, -14], [2.1, -26], [2.45, 12], [2.9, -8], [3.35, -40], [3.95, 34], [4.45, 0], [5, 0]]) + Math.sin(t * 0.7) * 2.4;
          const tilt = along(p, [[-1, 30], [0.2, 9], [2, 5], [3.3, 11], [4.4, 0]]) + Math.sin(t * 0.9 + 1) * 1.2;
          const size = along(p, [[-1, 0.7], [0.2, 1], [1.3, 1.04], [2.1, 1.04], [3.3, 0.86], [4, 0.86], [4.5, 1.06]]);
          rig.style.transform = `translate3d(-50%,${((1 - come) * 60).toFixed(1)}px,0) scale(${size.toFixed(3)}) rotateX(${tilt.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg)`;
          // Idea and concept: one drawing, then the whole story dealt out on a curve around the viewer, on one line, in the colours it will have
          const R = phone ? 238 : 318, small = phone ? 0.5 : 0.62, off = ss(p, 1.8, 2.04);
          boards.forEach((b, i) => {
            const n = [0, -2, -1, 1, 2][i], a = n * 0.41, far = Math.abs(n), k = ss(p, 0.86 + far * 0.09, 1.16 + far * 0.09), mine = i ? k : 1, shrink = i ? small : 1 - (1 - small) * ss(p, 0.86, 1.1);
            const go = clamp(off * 1.5 - far * 0.2), bob = Math.sin(t * 1.1 + n) * 2 * k;
            put(b, (i ? clamp(k * 2) : come) * (1 - go), Math.sin(a) * R, bob - (1 - mine) * 150 - go * 40, (1 - Math.cos(a)) * R * 0.9 + (1 - mine) * 120 - go * 420, (-a * 180) / Math.PI, (1 - mine) * -95 + go * 50, (1 - mine) * n * 9, shrink);
          });
          const drawn = ss(p, 1.12, 1.5), led = (1 - off) * clamp(drawn * 6);
          way.style.visibility = led > 0.01 ? "visible" : "hidden";
          if (led > 0.01) {
            way.style.opacity = led.toFixed(3);
            wire.style.strokeDashoffset = (1 - drawn).toFixed(3);
            knots.forEach((c, i) => { c.style.opacity = clamp((drawn - i * 0.22) * 9).toFixed(2); });
          }
          chips.forEach((c, i) => { const k = ss(p, 1.2 + i * 0.05, 1.42 + i * 0.05), n = i - 2; put(c, k * (1 - off), n * 27, -178 * small - 30 - (1 - k) * 90 - off * 60, 34 + Math.sin(t * 1.3 + i) * 5, (1 - k) * 260 + Math.sin(t * 0.8 + i * 0.9) * 26, (1 - k) * 200 + 14); });

          // Editing: the takes run through, light cuts them apart, the weak ones drop, the rest close up on the one that stays
          const roll = 1 - ss(p, 1.78, 2.1), cuts = [2.2, 2.27, 2.34], fall = ss(p, 2.38, 2.6), close = ss(p, 2.5, 2.72), grow = ss(p, 2.68, 2.9), away = 1 - ss(p, 2.86, 2.93), sz = 0.56, wide = 200 * sz + 5;
          const apart = cuts.reduce((x, c) => x + ss(p, c, c + 0.05), 0) / 3;
          takes.forEach((e, i) => {
            const lost = DROP.includes(i), n = i - MAIN, x = n * wide + Math.sign(n) * apart * 9 * Math.ceil(Math.abs(n) / 1.5);
            if (lost) { const f = clamp(fall * 1.35 - Math.abs(n) * 0.06); put(e, clamp((1.02 - roll) * 9) * (1 - f * f), x + roll * 1050, f * f * 330, Math.abs(n) * 11 - f * 90, -n * 5, f * -115, f * (n % 2 ? 46 : -38), sz); return; }
            const to = CLOSE[i] * wide * 0.8, x_ = x + (to - x) * close, back = i === MAIN ? 0 : grow;
            put(e, clamp((1.02 - roll) * 9) * (i === MAIN ? away : 1 - grow), x_ + roll * 1050 - back * Math.sign(n) * 60, 0, Math.abs(n) * 11 * (1 - close) + (i === MAIN ? 26 * close : -back * 160), -n * 5 * (1 - close * 0.5), 0, 0, i === MAIN ? sz + (1 - sz) * grow : sz);
          });
          const c = cuts.findIndex((x) => p > x - 0.035 && p < x + 0.055), beat = c < 0 ? 0 : 1 - Math.abs((p - cuts[c]) / 0.055);
          put(laser, clamp(beat * 1.6), c < 0 ? 0 : ([-1.5, 1.5, 0.5][c] * wide), 0, 44, 0, 0, 0);
          put(part.raw, 1 - ss(p, 2.98, 3.06) > 0 && p > 2.85 ? ss(p, 2.85, 2.9) * (1 - ss(p, 2.98, 3.06)) : 0);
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
        {[1, 2, 3, 4, 5].map((n) => <img key={n} className="board" src={`/shot/board-${n}.webp`} alt="" loading="lazy" decoding="async" />)}
        <svg className="way" viewBox="0 0 800 356"><path pathLength="1" d="M156 322C240 300 320 292 400 292S560 300 644 322" /><circle cx="156" cy="322" r="5" /><circle cx="277" cy="299" r="5" /><circle cx="400" cy="292" r="7" /><circle cx="523" cy="299" r="5" /><circle cx="644" cy="322" r="5" /></svg>
        {COLOURS.map((c) => <span key={c} className="chip" style={{ background: c }} />)}
        {Array.from({ length: TAKES }, (_, i) => <span key={i} className="take-f"><i style={{ backgroundPosition: `${(i / (TAKES - 1)) * 100}% 0` }} /></span>)}
        <span className="laser" />
        {img("raw", "raw")}
        {img("plate", "plate")}{img("l-ring", "ring")}{img("man", "man")}{img("l-title", "title")}{img("l-card", "card")}{img("fin", "fin")}
      </div>
    </div>
  );
}
