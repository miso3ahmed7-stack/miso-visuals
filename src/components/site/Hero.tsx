"use client";
import { useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import { makeClip } from "./clip";
import { AIR, limits, makeStage, picture, strike, type Box, type Light, type Tex } from "./gl";
import { asleep, clamp, cutline, damp, gsap, MOTION_OK, reels, ScrollTrigger, tilt, useGSAP, viewHeight } from "./motion";
import { SEAT, type Seat } from "./sign";
import Intro from "./Intro";

const ease = (k: number) => { const x = clamp(k); return x * x * (3 - 2 * x); };
/** Seconds: the great screen comes on, the playhead drops, the finished side is struck from the middle outwards, all of it is up. */
const CUE = { screen: 0.25, line: 0.75, side: 1.15, up: 2.7 };

/**
 * The editor's seat: a grading desk, a stage, one great screen. It is photographed in Blender once for each source of light
 * (blender/desk.py) and lit here. Left of the playhead is the room as it came out of the camera, right of it the finished
 * one; a hand can drag it. Scrolling flies over the desk into the screen, then runs the playhead across it.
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
        let gl = makeStage(canvas, () => { gl = null; delete el.dataset.gl; el.dataset.still = ""; cutline.up = true; });
        if (!gl) { el.dataset.still = ""; cutline.up = true; }
        const tall = innerWidth / innerHeight < 0.8, seat: Seat = SEAT[tall ? "tall" : "wide"], big = !tall && innerWidth * devicePixelRatio > 2200;
        const size = { W: 1, H: 1, w: 1, h: 1, top: 0, k: 1, zoom: 2, cap: 0, to: 0, stand: 0 };
        /** Where the playhead is, where a hand has put it, and how far the page has gone. */
        const head = { x: 50, hand: 50, held: false }, page = { p: 0 }, mouse = { x: 0, y: 0, tx: 0, ty: 0 };
        let dirty = true, near = true, ready = 0, shown = -1, air = 0, T = gl ? 0 : 9, t = 0;
        const great = seat.screens[seat.screens.length >> 1];
        const measure = () => {
          const W = pin.clientWidth, H = viewHeight(), full = pin.clientHeight, w = Math.max(W * 1.035, (full * seat.W) / seat.H), h = (w * seat.H) / seat.W, k = w / seat.W;
          const edge = seat.eye - (great[2] + great[4] / 2 - seat.zc) / seat.H; // the top of the great screen
          // On a phone the browser's bars leave little height. The picture moves up, as far as the headline allows, so that the
          // timeline on the desk still shows above the buttons; the guide stands on the desk, never on words or buttons.
          const box = pin.getBoundingClientRect().top, text = [".hero-sub", ".hero-cta"].map((q) => copy.querySelector<HTMLElement>(q)!).find((n) => n.offsetParent)!;
          const under = text.getBoundingClientRect().top - box, said = copy.querySelector("h1")!.getBoundingClientRect().bottom - box;
          const top = tall ? clamp(Math.max(Math.min(said + 34, under - (seat.show - edge) * h), said + 7) - edge * h, full - h, -H * 0.006) : clamp(H * 0.5 - h * 0.5, full - h, -H * 0.006), sh = great[4] * k;
          const head_ = top + edge * h;
          Object.assign(size, { W, H, w, h, top, k, cap: Math.max(0, tall ? Math.max(head_ - 25, said + 3) : head_ - 30), zoom: tall ? (W * 1.002) / (sh * 0.5625) : (H * 1.02) / sh, to: tall ? H * 0.47 : H / 2 });
          size.stand = Math.min(top + seat.stand * h, W <= 860 ? under - 4 : 1e5);
          cutline.floor = size.stand;
          gl?.size();
          dirty = true;
        };

        const layers: Record<string, Tex> = {}, PARTS = 7;
        const clip = gl && makeClip(gl, pin, { film: "/videos/chest-pair.mp4", still: "/videos/chest-pair.webp", pair: true }, () => { ready++; dirty = true; });
        const load = (name: string, src: string, put: (x: Tex, b: ImageBitmap) => void) => { const x = (layers[name] = gl!.tex()); picture(src).then((b) => { if (gl?.alive) put(x, b); b.close(); ready++; dirty = true; }).catch(() => {}); };
        if (gl) {
          const way = tall ? "tall" : "wide", color = (x: Tex, b: ImageBitmap) => gl!.fill(x, b, b.width, b.height), mono = (x: Tex, b: ImageBitmap) => gl!.mono(x, b);
          load("bg", `/hero/${way}-bg.webp`, color);
          load("bg-wall", `/hero/${way}-bg-wall.webp`, mono);
          load("fg", `/hero/${way}-fg.webp`, color);
          load("fg-wall", `/hero/${way}-fg-wall.webp`, mono);
          load("fg-desk", `/hero/${way}-fg-desk.webp`, color);
          load("reels", `/hero/reels${tall ? "-tall" : big ? "-2x" : ""}.webp`, color);
        }

        const lights = new Float32Array(12), spots = new Float32Array(Array.from({ length: 12 }, (_, i) => [(i + 0.5) / 12, 0.8, 0.1, 9]).flat()), dark = new Float32Array(12);
        const paint = (now: number, ms: number, e: number, at: number) => {
          if (!gl || !clip || ready < PARTS) return;
          const { W, H, w, h, top, k } = size, far = seat.D, P = far * k;
          // It opens with the camera leaning in, and settles back into the seat: the desk comes up into the frame.
          const arrive = Math.exp(-T * 1.55) * (1 - e), walk = far * (1 - 1 / (1 + (size.zoom - 1) * e)) + arrive * 0.95, s0 = far / (far - walk);
          const mid = ((great[2] - seat.zc) * k), rest = top + seat.eye * h, sx = (mouse.x * 0.013 * (1 - e * 0.6) - arrive * 0.05) * W, sy = mouse.y * H * 0.006, eyeX = W / 2 + sx * 0.5, eyeY = rest + sy * 0.5 + (size.to - (rest - mid * s0)) * e;
          // The whole room is raw until the playhead has come down; then its finished side is struck.
          const cut = T < CUE.side ? W + 9 : at;
          // What is up by now
          const on = strike(clamp((T - CUE.screen) / 0.55), 0, 0), glow = 0.42 + 0.58 * on, studio = strike(clamp((T - CUE.side - 0.1) / 1.1), 1, 2), flash = T > CUE.side ? Math.exp(-(T - CUE.side) * 3) : 0, seen = 1 - e * 0.35;
          lights.forEach((_, i) => { lights[i] = strike(clamp((T - CUE.side - Math.abs(i - 5.5) * 0.085) / 0.6), 0, 0); });
          const a = clip.boxes(9 / 16);
          const beams: Light[] = tall ? [[-0.52, 0.2], [0.52, -0.2]].map(([u, turn], i) => ({ kind: "beam", x: W / 2 + u * W, y: top, w: H * 0.3, h: H * 0.75, turn: turn + Math.sin(t * 0.4 + i * 2) * 0.12, color: i ? [1, 0.8, 0.54] : [0.4, 1, 0.72], power: AIR.beam * 0.6 * studio * seen }))
            : [[-0.34, 0.26], [0.2, -0.16], [0.44, -0.3]].map(([u, turn], i) => ({ kind: "beam", x: W / 2 + u * W, y: -H * 0.1, w: H * 0.4, h: H * 1.05, turn: turn + Math.sin(t * 0.4 + i * 2) * 0.13, color: i % 2 ? [1, 0.8, 0.54] : [0.4, 1, 0.72], power: AIR.beam * 0.6 * studio * seen }));
          gl.begin(now, ms, cut > W - 2 ? undefined : {
            lights: [...beams, { kind: "halo", x: eyeX, y: eyeY - mid * s0, w: great[4] * 0.5625 * k * s0, h: great[4] * k * s0, color: [0.5, 1, 0.78], power: AIR.halo * (0.3 * studio + flash) * seen }],
            spill: [{ tex: clip.tex, box: a[1], x: -9999, y: -9999, w: 1, h: 1, power: 0.011 }], // only to gather its colours, which fall on the metal of the desk
          });
          // The films at the sides, the set over them with their panes left open, then the great screen: no light or mist ever lies on that picture.
          const film = (i: number) => {
            const [px, py, pz, turn, tallness] = seat.screens[i], m = i - (seat.screens.length >> 1), z = (far - py) * k + walk * k;
            if (z > P * 0.93) return;
            const c = P / (P - z), cx = eyeX + px * k * c, half = (tallness * 0.5625 * k * c) / 2;
            if (cx + half < 0 || cx - half > W) return;
            if (tall && Math.abs(m) > 1) return;
            // Where its raw take and its finished edit are in the sheet.
            const side = tall ? 2 : 4, n = tall ? (m < 0 ? 0 : 1) : m < 0 ? m + 3 : m + 2, cell = (j: number): Box => [(j % side) / side + 0.0008, Math.floor(j / side) / side + 0.0008, 1 / side - 0.0016, 1 / side - 0.0016], up = strike(clamp((T - CUE.side - Math.abs(m) * 0.16) / 0.55), 0, 0);
            gl!.draw({
              x: eyeX + px * k, y: eyeY - (pz - seat.zc) * k, z, ry: -turn, w: tallness * 0.5625 * k * (m ? 1.012 : 1), h: tallness * k * (m ? 1.006 : 1), lens: P, eye: [eyeX, eyeY],
              raw: m ? layers.reels : clip.tex, fin: m ? layers.reels : clip.tex, rawBox: m ? cell(n) : a[0], finBox: m ? cell(n + side * 2 - (tall ? 2 : 0)) : a[1], cut, shade: m ? (T < CUE.side ? 0.28 : 0.92 * Math.max(up, cut > cx ? 0.3 : 0)) : 0.3 + 0.7 * on,
            });
          };
          const middle = seat.screens.length >> 1;
          seat.screens.forEach((_, i) => { if (i !== middle) film(i); });
          const lay = (name: "bg" | "fg", s: number, mx: number, alpha: number) => gl!.lit({
            studio: layers[name], wall: layers[`${name}-wall`], sign: layers[name === "fg" ? "fg-desk" : "bg-wall"], letters: name === "fg", colour: name === "fg", crop: name === "fg" ? seat.crop : [0, 0, 1, 1],
            x: W / 2 + sx * mx, y: eyeY + sy * (mx - 0.5) + (0.5 - seat.eye) * h * s, w: w * s, h: h * s, cut, level: [studio * seen, (name === "fg" ? 1.3 : 0.3) * on], raw: [(name === "fg" ? 0.62 : 0.6) * glow, (name === "fg" ? 1 : 0.2) * on, 0.3 * on], alpha, spots, on: name === "fg" ? lights : dark, green: -1, floor: 1,
          });
          lay("bg", s0, 0.5, 1);
          gl.pour(cut);
          film(middle);
          const reach = seat.desk + 0.45, left = reach - walk;
          if (left > 0.3) lay("fg", (reach / left) * 1.035, 1.9, clamp((left - 0.3) / 0.7));
          gl.light([{ kind: "streak", x: cut, y: eyeY - mid * s0, w: W * 1.6, h: H * 0.3, color: [0.25, 1, 0.58], power: 1.1 * flash * (1 - e) }]);
          gl.dust({ x: W / 2, y: H * 0.45, w: W * 0.7, h: H * 0.5, power: AIR.dust * studio, shift: page.p * 1.6, cut });
          if (!("gl" in el.dataset)) { el.dataset.gl = ""; setTimeout(() => { if ("gl" in el.dataset) el.dataset.gl = "on"; }, 900); }
        };
        const tick = (_: number, ms: number) => {
          if (!near || asleep()) return;
          const dt = Math.min(0.05, ms / 1000), q = st.progress;
          page.p = Math.abs(q - page.p) > 0.5 ? q : damp(page.p, q, 13, dt);
          const p = page.p;
          // The lights come up once, when everything has arrived; whoever lands further down finds them on.
          if (ready >= PARTS && "gl" in el.dataset) T += p > 0.06 ? 1 : Math.min(0.25, ms / 1000);
          t += dt;
          if (T > CUE.up && !hinted) { hinted = true; if (p < 0.03 && !touched) hint.play(); }
          // A mouse, or the way the phone is held; where the phone does not say, a slow drift.
          const ax = mouse.tx + (tilt.live ? tilt.x : touch ? Math.sin(t * 0.55) * 0.6 : 0), ay = mouse.ty + (tilt.live ? tilt.y : touch ? Math.sin(t * 0.38 + 1) * 0.4 : 0);
          mouse.x = damp(mouse.x, ax, 3, dt);
          mouse.y = damp(mouse.y, ay, 3, dt);
          if (T > CUE.side && !("up" in el.dataset)) el.dataset.up = "";
          // With a hand on it or at rest it stays where it was put; scrolling takes over from there.
          const to = p < 0.05 ? head.hand : p < 0.4 ? head.hand + (100 - head.hand) * ((p - 0.05) / 0.35) ** 1.6 : p < 0.47 ? 100 : 100 - 100 * clamp((p - 0.47) / 0.45);
          head.x = damp(head.x, to, head.held ? 40 : 15, dt);
          const film = clip?.update() ?? false, drop = T > 0 ? ease((T - CUE.line) / 0.5) : 0, id = Math.round(p * 1e5) * 1e4 + Math.round(head.x * 60) + drop;
          // Mist moves even when nothing else does, at a film's pace.
          air += dt;
          const moving = T < CUE.up + 0.6 || ((tilt.live || !touch) && Math.abs(mouse.x - ax) + Math.abs(mouse.y - ay) > 0.02);
          if (!film && !dirty && !moving && !(air > 0.032 && !limits.weak && !limits.dim && p < 0.99) && id === shown) return;
          air = 0;
          const still = id === shown && !dirty;
          shown = id;
          dirty = false;
          const e = ease(p / 0.42), cut = (head.x / 100) * size.W;
          paint(performance.now(), ms, e, cut);
          if (still) return;
          line.style.transform = `translate3d(${cut.toFixed(1)}px,${(size.cap * (1 - e) - (1 - drop) * size.H * 1.1).toFixed(1)}px,0)`;
          if (!gl) el.style.setProperty("--x", head.x.toFixed(2)); // the stills are divided instead
          const c = clamp(1 - p * 12);
          copy.style.opacity = c.toFixed(3);
          copy.style.visibility = c > 0 ? "visible" : "hidden";
          const w = clamp((p - 0.38) / 0.08);
          words[0].style.opacity = (w * clamp((head.x - 14) / 16)).toFixed(3);
          words[1].style.opacity = (w * clamp((86 - head.x) / 16)).toFixed(3);
          cutline.x = head.x;
          cutline.walk = e;
          cutline.up = T > CUE.up;
          cutline.floor = size.stand * (1 - e) + (size.H - 12) * e;
        };
        let hinted = false, touched = false;
        const touch = matchMedia("(pointer: coarse)").matches;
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
          place(grab.from + (dx / size.W) * 100);
        };
        const up = (e: PointerEvent) => { if (e.pointerId === grab.id) { grab.id = -1; head.held = false; } };
        const slide = () => place(+range.value);
        // Once, shortly after arrival, the playhead swings to show that it moves.
        const hint = gsap.timeline({ paused: true }).to(head, { hand: 66, duration: 0.8, ease: "power2.inOut" }).to(head, { hand: 40, duration: 1.1, ease: "power2.inOut" }).to(head, { hand: 50, duration: 0.8, ease: "power2.inOut" });
        const stop = () => { touched = true; hint.kill(); };
        pin.addEventListener("pointerdown", stop, { once: true });
        const watch = (e: PointerEvent) => { if (e.pointerType === "mouse") { mouse.tx = (e.clientX / innerWidth) * 2 - 1; mouse.ty = (e.clientY / innerHeight) * 2 - 1; } };
        pin.addEventListener("pointermove", watch, { passive: true });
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
          cutline.floor = 0;
          cutline.up = false;
          pin.removeEventListener("pointermove", watch);
          pin.removeEventListener("pointerdown", stop);
          pin.removeEventListener("pointerdown", down);
          pin.removeEventListener("pointermove", move);
          pin.removeEventListener("pointerup", up);
          pin.removeEventListener("pointercancel", up);
          range.removeEventListener("input", slide);
          clip?.dispose();
          gl?.dispose();
          delete el.dataset.gl;
          delete el.dataset.up;
          [line, copy, ...words].forEach((n) => n.removeAttribute("style"));
        };
      });
    },
    { scope: root },
  );

  // The room before its lights come up: the first thing painted, and all there is without a canvas.
  const still = (v: "raw" | "fin") => (
    <picture>
      <source media="(max-aspect-ratio: 4/5)" srcSet={`/hero/tall-${v}.webp`} />
      <img src={`/hero/wide-${v}.webp`} alt="" decoding="async" fetchPriority={v === "raw" ? "high" : undefined} loading={v === "raw" ? undefined : "lazy"} />
    </picture>
  );
  return (
    <>
      <section ref={root} id="top" data-scene="hero" className="hero" style={{ "--x": 50 } as CSSProperties}>
        <div className="pin">
          <div className="first" aria-hidden="true">
            {(["raw", "fin"] as const).map((v) => <div key={v} className={`take take-${v}`}><div className="set">{still(v)}</div></div>)}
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
              <a className="btn" data-magnet="" href="#work" onClick={(e) => { if (!reels.ready) return; e.preventDefault(); reels.show(0, e.currentTarget.getBoundingClientRect()); }}><svg className="hero-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>Watch the work</a>
            </div>
          </div>
        </div>
      </section>
      <Intro text={s.intro.text} />
    </>
  );
}
