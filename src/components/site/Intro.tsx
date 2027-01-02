"use client";
import { useRef } from "react";
import { FRAMES } from "@/lib/defaults";
import { makeStage, picture, type Stage, type Tex } from "./gl";
import { asleep, clamp, damp, gsap, isPhone, MOTION_OK, ScrollTrigger, useGSAP, viewHeight } from "./motion";
import Rich from "./Rich";

/** Screens in the air at once, how deep the space is, and how far away the eye is. */
const N = 22, DEEP = 4200, LENS = 1100;

/**
 * The one paragraph that says what the work is. It stands still while finished frames fly out of the depth and past the
 * viewer on every side: by themselves at rest, faster while the page moves. All of it is one canvas.
 */
export default function Intro({ text }: { text: string }) {
  const root = useRef<HTMLElement>(null);
  const plate = useRef<HTMLCanvasElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, pin = el.querySelector<HTMLElement>(".pin")!, words = [...el.querySelectorAll<HTMLElement>("[data-w]")];
        let gl: Stage | null = null, near = false, asked = false, p = 0, fly = 0, was = scrollY, push = 0;
        const view = { W: 1, H: 1, w: 1, rx: 1, ry: 1 }, eye = { x: 0, y: 0, tx: 0, ty: 0 }, tex: Tex[] = [];
        const measure = () => {
          const W = pin.clientWidth, H = viewHeight(), phone = isPhone();
          Object.assign(view, { W, H, w: phone ? 168 : 250, rx: phone ? W * 0.74 : W * 0.46, ry: phone ? H * 0.42 : H * 0.52 });
          gl?.size();
        };
        const build = () => {
          if (asked) return;
          asked = true;
          gl = makeStage(plate.current!, () => { gl = null; });
          if (!gl) return;
          measure();
          FRAMES.forEach((f, i) => {
            tex[i] = gl!.tex();
            picture(f, isPhone() ? 360 : undefined).then((b) => { if (gl?.alive) gl.fill(tex[i], b, b.width, b.height); b.close(); }).catch(() => {});
          });
        };
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onRefresh: measure });
        const early = ScrollTrigger.create({ trigger: el, start: "top 260%", once: true, onEnter: build });
        const see = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { near = x.isActive; was = scrollY; } });
        let lit = -1;
        const tick = (_: number, ms: number) => {
          if (!near || asleep()) return;
          const dt = Math.min(0.05, ms / 1000), dy = clamp((scrollY - was) / view.H, -0.3, 0.3);
          was = scrollY;
          p = damp(p, st.progress, 10, dt);
          push = damp(push, dy / Math.max(dt, 0.008), 7, dt);
          fly += (190 + push * 1500) * dt;
          const k = clamp((p - 0.04) / 0.72) * (words.length + 5);
          if (Math.abs(k - lit) > 0.004) { lit = k; words.forEach((w, i) => { w.style.opacity = (0.28 + 0.72 * clamp((k - i) / 5)).toFixed(3); }); }
          if (!gl) return;
          eye.x = damp(eye.x, eye.tx, 4, dt);
          eye.y = damp(eye.y, eye.ty, 4, dt);
          const { W, H, w, rx, ry } = view, span = DEEP + LENS * 0.8, cx = W / 2 + eye.x * W * 0.09, cy = H / 2 + eye.y * H * 0.07;
          gl.begin(performance.now(), ms);
          const all = Array.from({ length: N }, (_, i) => ({ i, z: ((((i * span) / N + fly) % span) + span) % span - DEEP })).sort((a, b) => a.z - b.z);
          for (const { i, z } of all) {
            const t = tex[(i * 5) % tex.length], a = i * 2.39996 + 0.7, c = Math.cos(a), s = Math.sin(a);
            if (!t?.w) continue;
            const far = clamp((z + DEEP) / 900), close = clamp((LENS * 0.8 - z) / 300);
            gl.draw({ x: W / 2 + c * rx, y: H / 2 + s * ry, z, w, h: (w * 16) / 9, ry: -c * 0.75 + Math.sin(fly / 900 + i) * 0.12, lens: LENS, eye: [cx, cy], raw: t, fin: t, cut: 0, radius: 8, shade: 0.25 + 0.75 * clamp((z + DEEP) / (DEEP * 0.9)), alpha: far * close, edge: 0.1 });
          }
        };
        const point = (e: PointerEvent) => { if (e.pointerType !== "touch") { eye.tx = (e.clientX / innerWidth) * 2 - 1; eye.ty = (e.clientY / innerHeight) * 2 - 1; } };
        addEventListener("pointermove", point, { passive: true });
        gsap.ticker.add(tick);
        return () => {
          removeEventListener("pointermove", point);
          gsap.ticker.remove(tick);
          [st, early, see].forEach((x) => x.kill());
          gl?.dispose();
          words.forEach((w) => w.removeAttribute("style"));
        };
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} data-scene="tunnel" className="intro-in" aria-label="What we do">
      <div className="pin">
        <canvas ref={plate} className="stage" aria-hidden="true" />
        <p className="intro"><Rich text={text} /></p>
      </div>
    </section>
  );
}
