"use client";
import { useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import { makeClip } from "./clip";
import { AIR, limits, makeStage, picture, strike, type Box, type Tex } from "./gl";
import { clamp, cutline, damp, gsap, MOTION_OK, ScrollTrigger, useGSAP, viewHeight } from "./motion";
import Intro from "./Intro";

const UPRIGHT = "(max-width: 860px) and (orientation: portrait)";
/** How far the camera stands from the big screen and from the timeline in front of it, in the units of blender/room.py. */
const FAR = 18.4, NEAR = 12.9;
/** Where the big screen is in the picture: printed by blender/room.py, repeated in site.css for the first paint. */
const SCREEN = { tall: [0.2444, 0.22012, 0.51121, 0.45441], wide: [0.39046, 0.1012, 0.21909, 0.69243] };

/**
 * The cutting room, filmed twice: once as it comes in and once as it goes out. The playhead divides the two, and a hand
 * can drag it. Scrolling walks the camera up to the big screen, then runs the playhead across it. The first paint is
 * plain pictures; as soon as the stage is ready everything is drawn on one canvas instead.
 */
export default function Hero({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const plate = useRef<HTMLCanvasElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, pin = el.querySelector<HTMLElement>(".pin")!, canvas = plate.current!;
        const line = el.querySelector<HTMLElement>(".playline")!, copy = el.querySelector<HTMLElement>(".hero-copy")!, words = [...el.querySelectorAll<HTMLElement>(".word")];
        const range = el.querySelector<HTMLInputElement>(".hero-range")!;
        let gl = makeStage(canvas, () => { gl = null; delete el.dataset.gl; });
        const box = { W: 1, H: 1, x: 0, y: 0, w: 1, h: 1, sx: 0, sy: 0, sw: 1, sh: 1, zoom: 2, cap: 0, to: 0 };
        /** Where the playhead is, where a hand has put it, and how far the page has gone. */
        const head = { x: 50, hand: 50, held: false }, page = { p: 0 };
        let dirty = true, near = true, ready = 0, shown = -1, lit = 0, mist = 0;
        const measure = () => {
          const W = pin.clientWidth, H = viewHeight(), tall = matchMedia(UPRIGHT).matches;
          const w = tall ? Math.max(W, H / 2) : Math.max(W, (H * 16) / 9), h = tall ? w * 2 : (w * 9) / 16, type = Math.min(W * 0.104, H * 0.056);
          const y = tall ? Math.max((H - h) / 2, 112 + type * 1.9 - h * 0.22) : (H - h) / 2, x = (W - w) / 2, [a, b, c, d] = tall ? SCREEN.tall : SCREEN.wide;
          Object.assign(box, { W, H, x, y, w, h, sx: x + (a + c / 2) * w, sy: y + (b + d / 2) * h, sw: c * w, sh: d * h, cap: Math.max(0, y + b * h - 30) });
          // Upright, the video grows to the width of the phone and stays whole. On a wide view it stands full height.
          box.zoom = tall ? W / box.sw : (H / box.sh) * 1.02;
          box.to = tall ? H * 0.47 : H / 2;
          gl?.size();
          dirty = true;
        };

        /* The pictures of the room, and the reel on its screen. */
        const tall = matchMedia(UPRIGHT).matches, big = !tall && innerWidth * devicePixelRatio > 2200;
        const layers: Tex[] = [];
        const clip = gl && makeClip(gl, pin, { film: "/videos/chest-pair.mp4", still: "/videos/chest-pair.webp", pair: true }, () => { ready++; dirty = true; });
        if (gl) ["raw-bg", "fin-bg", "raw-fg", "fin-fg"].forEach((n, i) => {
          layers[i] = gl!.tex();
          picture(`/hero/${tall ? "tall" : "wide"}-${n}${big ? "-2x" : ""}.webp`).then((b) => { if (gl?.alive) gl.fill(layers[i], b, b.width, b.height); b.close(); ready++; dirty = true; }).catch(() => {});
        });

        const FULL: Box = [0, 0, 1, 1];
        /** The band of the front picture that has anything in it: the rest would be drawn for nothing. */
        const DESK: Box = tall ? [0, 0.63, 1, 0.175] : [0, 0.73, 1, 0.26];
        const paint = (now: number, ms: number, e: number, cut: number) => {
          if (!gl || !clip || ready < 5) return;
          const walked = FAR * (1 - 1 / box.zoom) * e, z = FAR / (FAR - walked), close = NEAR - walked, bz = close > 1.4 ? NEAR / close : 0;
          const cy = box.sy + (box.to - box.sy) * e;
          /** A picture of the room, grown around the middle of the big screen. */
          const put = (k: number) => ({ x: box.sx + (box.x + box.w / 2 - box.sx) * k, y: cy + (box.y + box.h / 2 - box.sy) * k, w: box.w * k, h: box.h * k });
          const S = box.sh * z, top = cy - S * 0.62, foot = cy + S * 0.5, on = lit * (1 - e * 0.5), [a, b] = clip.boxes(box.sw / box.sh), one = { tex: clip.tex, box: b, x: box.sx };
          // The grade and the light belong to the finished side of the room. The videos keep their own colours.
          gl.begin(now, ms, cut > box.W - 2 ? undefined : {
            lights: [
              { kind: "halo", x: box.sx, y: cy, w: box.sw * z, h: S, color: [0.78, 0.9, 1], power: AIR.halo * 0.4 * on },
              ...([[-0.5, 0.1, [1, 0.8, 0.52]], [0.5, -0.07, [1, 0.8, 0.52]], [1.5, 0.12, [0.45, 1, 0.78]], [2.6, -0.1, [1, 0.82, 0.56]]] as [number, number, [number, number, number]][]).map(([a, turn, color], i) => ({ kind: "beam" as const, x: box.sx + a * box.sw * 1.42 * z, y: top, w: box.sw * z * 1.25, h: S * 1.4, turn: turn + Math.sin(now / 2600 + i * 2) * 0.035, color, power: AIR.beam * strike(lit, i) * (1 - e * 0.5) })),
              { kind: "pool", x: box.sx + box.sw * 0.5 * z, y: foot + S * 0.1, w: box.sw * z * 2.6, h: S * 0.2, color: [1, 0.76, 0.46], power: AIR.pool * on },
            ],
            spill: [
              { ...one, y: cy, w: box.sw * z, h: S, power: AIR.spill * on, grow: 1.1 },
              { ...one, y: foot + S * 0.12, w: box.sw * z * 1.2, h: S * 0.05, power: AIR.spill * 0.7 * on, grow: 0.8 },
            ],
          });
          gl.draw({ ...put(z), raw: layers[0], fin: layers[1], rawBox: FULL, finBox: FULL, cut, grade: lit });
          gl.pour(cut);
          gl.draw({ x: box.sx, y: cy, w: box.sw * z, h: box.sh * z, raw: clip.tex, fin: clip.tex, rawBox: a, finBox: b, cut });
          const n_ = put(bz), near_ = { ...n_, y: n_.y + (DESK[1] + DESK[3] / 2 - 0.5) * n_.h, h: n_.h * DESK[3] };
          if (bz) gl.draw({ ...near_, raw: layers[2], fin: layers[3], rawBox: DESK, finBox: DESK, cut, grade: lit, alpha: clamp((close - 1.8) / 2.6) });
          gl.dust({ x: box.sx + box.sw * 0.4 * z, y: cy, w: box.W * 0.7, h: box.H * 0.5, power: AIR.dust * lit, shift: page.p * 1.6, cut });
          if (!("gl" in el.dataset)) el.dataset.gl = "";
        };
        const tick = (_: number, ms: number) => {
          if (!near || document.hidden) return;
          const dt = Math.min(0.05, ms / 1000), q = st.progress;
          page.p = Math.abs(q - page.p) > 0.5 ? q : damp(page.p, q, 13, dt);
          const p = page.p;
          // With a hand on it or at rest it stays where it was put; scrolling takes over from there.
          const to = p < 0.05 ? head.hand : p < 0.4 ? head.hand + (100 - head.hand) * ((p - 0.05) / 0.35) ** 1.6 : p < 0.47 ? 100 : 100 - 100 * clamp((p - 0.47) / 0.45);
          head.x = damp(head.x, to, head.held ? 40 : 15, dt);
          const film = clip?.update() ?? false, id = Math.round(p * 1e5) * 1e4 + Math.round(head.x * 60);
          // Mist and grain move even when nothing else does, at a film's pace.
          if (ready >= 5 && lit < 1) { lit = Math.min(1, lit + dt * 0.62); dirty = true; }
          mist += dt;
          const air = mist > 0.032 && !limits.weak && !limits.dim && p < 0.99;
          if (!film && !dirty && !air && id === shown) return;
          mist = 0;
          const still = id === shown && !dirty;
          shown = id;
          dirty = false;
          const k = clamp(p / 0.42), e = k * k * (3 - 2 * k), cut = (head.x / 100) * box.W;
          paint(performance.now(), ms, e, cut);
          if (still) return;
          line.style.transform = `translate3d(${cut.toFixed(1)}px,${(box.cap * (1 - e)).toFixed(1)}px,0)`;
          const c = clamp(1 - p * 12);
          copy.style.opacity = c.toFixed(3);
          copy.style.visibility = c > 0 ? "visible" : "hidden";
          const w = clamp((p - 0.38) / 0.08);
          words[0].style.opacity = (w * clamp((head.x - 14) / 16)).toFixed(3);
          words[1].style.opacity = (w * clamp((86 - head.x) / 16)).toFixed(3);
          cutline.x = head.x;
          cutline.walk = e;
        };
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onRefresh: measure });
        const see = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { near = x.isActive; dirty = true; if (near) clip?.play(); else clip?.pause(); } });
        const redo = () => { dirty = true; };
        addEventListener("look", redo);
        measure();
        // The words and the room first; the moving picture once the page has settled.
        const roll = () => { if (near) clip?.play(); };
        if (document.readyState === "complete") roll(); else addEventListener("load", roll, { once: true });

        const place = (x: number) => { head.hand = clamp(x, 2, 98); range.value = String(head.hand); };
        const grab = { id: -1, x: 0, from: 50, on: false };
        const down = (e: PointerEvent) => {
          roll(); // a phone that refuses to start videos by itself starts them on the first touch
          if (page.p > 0.05 || e.button || (e.target as Element).closest("a,button")) return;
          Object.assign(grab, { id: e.pointerId, x: e.clientX, from: head.hand, on: false });
        };
        const move = (e: PointerEvent) => {
          if (e.pointerId !== grab.id) return;
          const dx = e.clientX - grab.x;
          if (!grab.on) {
            if (Math.abs(dx) < 6) return;
            grab.on = head.held = true;
            try { pin.setPointerCapture(e.pointerId); } catch {}
          }
          place(grab.from + (dx / box.W) * 100);
        };
        const up = (e: PointerEvent) => { if (e.pointerId === grab.id) { grab.id = -1; head.held = false; } };
        const slide = () => place(+range.value);
        // Once, shortly after arrival, the playhead swings to show that it moves.
        const hint = gsap.timeline({ delay: 1.8 }).to(head, { hand: 66, duration: 0.8, ease: "power2.inOut" }).to(head, { hand: 40, duration: 1.1, ease: "power2.inOut" }).to(head, { hand: 50, duration: 0.8, ease: "power2.inOut" });
        const stop = () => hint.kill();
        pin.addEventListener("pointerdown", stop, { once: true });
        pin.addEventListener("pointerdown", down);
        pin.addEventListener("pointermove", move);
        pin.addEventListener("pointerup", up);
        pin.addEventListener("pointercancel", up);
        range.addEventListener("input", slide);
        gsap.ticker.add(tick);
        return () => {
          hint.kill();
          gsap.ticker.remove(tick);
          removeEventListener("load", roll);
          removeEventListener("look", redo);
          st.kill();
          see.kill();
          cutline.x = 50;
          pin.removeEventListener("pointerdown", stop);
          pin.removeEventListener("pointerdown", down);
          pin.removeEventListener("pointermove", move);
          pin.removeEventListener("pointerup", up);
          pin.removeEventListener("pointercancel", up);
          range.removeEventListener("input", slide);
          clip?.dispose();
          gl?.dispose();
          delete el.dataset.gl;
          [line, copy, ...words].forEach((n) => n.removeAttribute("style"));
        };
      });
    },
    { scope: root },
  );

  const still = (v: "raw" | "fin", layer: "bg" | "fg") => (
    <picture>
      <source media={UPRIGHT} srcSet={`/hero/tall-${v}-${layer}.webp`} />
      <img src={`/hero/wide-${v}-${layer}.webp`} alt="" decoding="async" fetchPriority={layer === "bg" ? "high" : undefined} />
    </picture>
  );
  return (
    <>
      <section ref={root} id="top" data-scene="hero" className="hero" style={{ "--x": 50 } as CSSProperties}>
        <div className="pin">
          <div className="first" aria-hidden="true">
            {(["raw", "fin"] as const).map((v) => <div key={v} className={`take take-${v}`}><div className="set">{still(v, "bg")}{still(v, "fg")}</div></div>)}
          </div>
          <canvas ref={plate} className="stage" aria-hidden="true" />
          <p className="word word-raw" aria-hidden="true">Raw</p>
          <p className="word word-fin" aria-hidden="true">Finished</p>
          <span className="playline" aria-hidden="true"><svg viewBox="0 0 24 30"><path d="M2 0h20a2 2 0 0 1 2 2v15L12 30 0 17V2a2 2 0 0 1 2-2z" /></svg></span>
          <input className="hero-range" type="range" min="2" max="98" step="1" defaultValue="50" aria-label="Drag from the raw take to the finished edit" />
          <div className="hero-copy">
            <h1 aria-label={`${s.brand}. ${s.hero.statementLine1} ${s.hero.statementLine2}`}>{s.hero.statementLine1}<br />{s.hero.statementLine2}</h1>
            <p className="hero-sub">{s.hero.subtitle}</p>
            <div className="hero-cta">
              <a className="btn btn-lit" data-magnet="" href="#contact">Start a project</a>
              <a className="btn" data-magnet="" href="#work">See the work</a>
            </div>
          </div>
        </div>
      </section>
      <Intro text={s.intro.text} />
    </>
  );
}
