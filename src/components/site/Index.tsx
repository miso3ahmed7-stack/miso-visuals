"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Project } from "@/lib/types";
import { sourceOf, spare } from "./clip";
import Flip from "./Flip";
import { AIR, picture, strike, type Tex } from "./gl";
import { asleep, clamp, damp, gsap, isPhone, MOTION_OK, reducedMotion, reels, ScrollTrigger, tilt, useGSAP, viewHeight, whenIdle } from "./motion";
import { playable } from "./Player";
import { shared } from "./surface";

/** The can as blender/can.py photographed it. Everything is in radii of the can; the camera looks down on it by eleven degrees and keeps no perspective. */
const CAN = { w: 2.09, h: 0.92388, sin: Math.sin(0.19199), cos: Math.cos(0.19199), tall: 0.5 };
/** From one can to the next, and the whole picture of one, as parts of its width. The same numbers stand in site.css. */
const STEP = (CAN.tall * CAN.cos) / CAN.w, PIC = CAN.h / CAN.w;
/** A label, laid flat: pixels, and how much of the can it goes round. */
const LABEL = { w: 1536, h: 208, span: 2 };
/** Finish of each can from the top, and which way each one turns. */
const FINISH = [0, 1, 0, 2, 1, 0, 1], DIR = (i: number) => (i % 2 ? 1 : -1);
const noise = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/** Camera tape with the title on it, torn off by hand, and a print of the film stuck beside it: one strip for each project. */
async function labels(projects: Project[], display: string, body: string) {
  const c = document.createElement("canvas"), x = c.getContext("2d")!, { w, h } = LABEL, at = (deg: number) => w / 2 + ((deg * Math.PI) / 180 / LABEL.span) * w;
  c.width = w;
  c.height = h * projects.length;
  await Promise.all(projects.map(async (p, i) => {
    const y = h * i, src = sourceOf(p), pic = src ? await picture(src.still).catch(() => null) : null;
    const l = at(-46), r = pic ? at(25) : at(40), top = y + 12, foot = y + h - 12;
    x.save();
    x.beginPath();
    for (let k = 0; k <= 14; k++) x.lineTo(l + noise(i * 31 + k) * 15 - (k % 2) * 5, top + ((foot - top) * k) / 14);
    for (let k = 14; k >= 0; k--) x.lineTo(r - noise(i * 57 + k + 20) * 15 + (k % 2) * 5, top + ((foot - top) * k) / 14);
    x.closePath();
    x.clip();
    x.fillStyle = "#efeade";
    x.fillRect(l - 20, top, r - l + 40, foot - top);
    // The weave of the tape, and where hands have been
    for (let k = 0; k < 420; k++) { x.fillStyle = `rgba(${k % 3 ? "70,62,44" : "255,255,255"},${0.03 + noise(k + i * 9) * 0.05})`; x.fillRect(l - 20 + noise(k * 3 + i) * (r - l + 40), top + noise(k * 7 + i) * (foot - top), 20 + noise(k) * 120, 1.5); }
    x.fillStyle = "#16201a";
    x.textBaseline = "alphabetic";
    const room = r - l - 82;
    let px = 92;
    x.font = `800 ${px}px ${display}`;
    px = Math.min(px, (px * room) / x.measureText(p.title).width);
    x.font = `800 ${px}px ${display}`;
    x.fillText(p.title, l + 40, y + 112);
    x.fillStyle = "#4c564f";
    x.font = `600 46px ${body}`;
    x.fillText([p.category, p.year].filter(Boolean).join(", "), l + 42, y + 171);
    x.restore();
    if (!pic) return;
    // The print: the finished side, the part with the face, in a white border, never quite straight
    const a = at(31), b = at(47.5), pw = b - a, ph = h - 26, half = src!.pair ? pic.width / 2 : 0, sw = pic.width - half, sh = (sw * (ph - 18)) / (pw - 18);
    x.save();
    x.translate((a + b) / 2, y + h / 2);
    x.rotate((noise(i + 3) - 0.5) * 0.05);
    x.fillStyle = "#f4f2ea";
    x.fillRect(-pw / 2, -ph / 2, pw, ph);
    x.drawImage(pic, half, pic.height * 0.13, sw, Math.min(sh, pic.height * 0.87), -pw / 2 + 9, -ph / 2 + 9, pw - 18, ph - 18);
    x.restore();
    pic.close();
  }));
  return c;
}

/**
 * Every project on one shelf: a stack of film cans with the title on a strip of camera tape. They drop into place and turn
 * until every label faces the front, slide out as they pass the middle of the view or under a mouse, and open the full video
 * when pressed. Without a canvas the same projects are a plain list in the same place.
 */
export default function Index({ projects, instagramUrl }: { projects: Project[]; instagramUrl: string }) {
  const root = useRef<HTMLElement>(null);
  const plate = useRef<HTMLCanvasElement>(null);
  const [front, setFront] = useState(0);
  const n = projects.length;
  const key = projects.map((p) => p.id + p.title + p.category + p.videoUrl).join("|");

  useGSAP(
    () => {
      if (!n) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, shelf = el.querySelector<HTMLElement>(".cans")!, canvas = plate.current!, pen = canvas.getContext("2d")!, hall = el.querySelector<HTMLElement>(".hall")!, rows = [...shelf.querySelectorAll<HTMLElement>("li")];
        const size = { w: 1, W: 1, H: 1, mx: 0, top: 0 }, cans = projects.map((_, i) => ({ out: 0, lean: 0, spin: (2.6 + noise(i + 11) * 2.4) * DIR(i), rest: (noise(i * 5 + 1) - 0.5) * 0.1, side: (noise(i * 3 + 7) - 0.5) * 0.02 }));
        let gone = false, asked = false, ready = false, live = false, T = 0, t = 0, hover = -1, press = -1, pressed = 0, was = "", told = 0, swing = 0, tex: { cans: Tex; labels: Tex } | null = null, sheet: HTMLCanvasElement | null = null, made: unknown = null;
        const measure = () => {
          const w = shelf.clientWidth, phone = isPhone(), mx = phone ? Math.round((innerWidth - w) / 2) : 90, top = phone ? 190 : 240;
          Object.assign(size, { w, mx, top, W: w + mx * 2, H: Math.round(top + w * (STEP * (n - 1) + PIC) + w * 0.34) });
          Object.assign(canvas.style, { left: `${-mx}px`, top: `${-top}px`, width: `${size.W}px`, height: `${size.H}px` });
          was = "";
        };
        /** Puts the pictures on the shared surface, and again if the device has taken that away in the meantime. */
        const stock = () => {
          const d = shared();
          if (!d || gone || made === d) return;
          made = d;
          const big = !isPhone() && devicePixelRatio > 1;
          tex = { cans: d.gl.tex(), labels: d.gl.tex() };
          const mine = tex;
          void Promise.all([
            picture(`/shot/cans${big ? "-2x" : ""}.webp`).then((b) => { if (made === d && !gone) d.gl.fill(mine.cans, b, b.width, b.height); b.close(); }),
            document.fonts.ready.then(async () => {
              if (!sheet) { const face = (s: string) => getComputedStyle(el.querySelector(s)!).fontFamily; sheet = await labels(projects, face("h2"), face(".index-more")); }
              if (made === d && !gone) d.gl.fill(mine.labels, sheet, sheet.width, sheet.height);
            }),
          ]).then(() => { if (!gone && mine.cans.w && mine.labels.w) { ready = true; el.dataset.gl = ""; was = ""; } }).catch(() => {});
        };
        const build = () => { if (asked || gone) return; asked = true; measure(); stock(); };
        const tick = (_: number, ms: number) => {
          if (!live || !asked || asleep()) return;
          stock();
          if (!ready || !tex) return;
          const d = shared();
          if (!d) return;
          const dt = Math.min(0.05, ms / 1000), H = viewHeight(), { w, W, mx, top } = size, y0 = shelf.getBoundingClientRect().top, phone = isPhone();
          if (!T && y0 > H * 0.62) return;
          T += Math.min(0.25, ms / 1000);
          t += dt;
          const all = 0.5 + n * 0.1, settled = T > all + 1.2, half = H * (phone ? 0.5 : 0.52);
          // The one in front: under the mouse, or else the one passing the middle of the view.
          let best = 0, near = 1e9;
          const centre = (i: number) => y0 + w * (STEP * i + PIC * 0.62);
          for (let i = 0; i < n; i++) { const q = Math.abs(centre(i) - half); if (q < near) { near = q; best = i; } }
          const lead = hover >= 0 ? hover : best;
          if (settled && t - told > 0.16) { told = t; setFront(lead); }
          if (press >= 0) { pressed += dt; if (pressed > 0.9) press = -1; }
          swing = damp(swing, tilt.x, 4, dt);
          let moving = !settled || press >= 0;
          cans.forEach((c, i) => {
            const pull = hover >= 0 ? (i === hover ? 1 : 0) : Math.exp(-(((centre(i) - half) / (w * STEP * 0.72)) ** 2)) * (settled ? 1 : 0), to = press === i ? 1.9 * Math.sin(Math.min(1, pressed / 0.55) * Math.PI * 0.5) * (1 - clamp((pressed - 0.55) / 0.35)) + pull * clamp((pressed - 0.55) / 0.35) : pull;
            const o = damp(c.out, to, press === i ? 16 : 8, dt), a = ((centre(i) - half) / H) * 0.3 * DIR(i) + swing * 0.16 * DIR(i), q = damp(c.lean, a, 7, dt);
            if (Math.abs(o - c.out) + Math.abs(q - c.lean) > 2e-4) moving = true;
            c.out = o;
            c.lean = q;
          });
          const on = [0, 1, 2].map((k) => strike(clamp((T - 0.1) / 1.3), k, 3));
          hall.style.opacity = (strike(clamp((T - 0.1) / 1.3), 1, 2) * (phone ? 0.5 : 0.72)).toFixed(3);
          // Nothing is drawn while nothing moves: the last picture stays up.
          const id = `${W} ${swing.toFixed(2)}`;
          if (!moving && id === was) return;
          was = id;
          const gl = d.gl, h = w * PIC, floor = top + w * (STEP * (n - 1) + PIC * 0.975);
          gl.size(W, size.H, "picture");
          gl.begin(performance.now(), ms);
          if (gl.asking) { was = ""; return; }
          gl.light([
            { kind: "pool", x: W / 2, y: floor, w: w * 1.7, h: w * 0.34, color: [0.3, 0.95, 0.6], power: AIR.pool * 0.85 * on[1] },
            { kind: "ring", x: W / 2, y: floor - w * 0.1, w: w * 1.2, h: w * 0.27, color: [0.25, 1, 0.58], power: AIR.ring * 0.75 * on[2] },
          ]);
          const put = (i: number, mirror = 0) => {
            const c = cans[i], s = T - 0.12 - (n - 1 - i) * 0.1;
            if (s <= 0 || y0 + w * (STEP * i + PIC) < -H * 0.35 || y0 + w * STEP * i > H * 1.35) return;
            // It falls, touches, and rings a little; its turn runs down like a coin's.
            const fall = Math.min(1, s / 0.5), ring = s > 0.5 ? Math.abs(Math.sin((s - 0.5) * 15)) * Math.exp(-(s - 0.5) * 8) * w * 0.022 : 0, drop = (1 - fall * fall) * w * 0.62 + ring, grow = 1 + c.out * 0.022;
            const cx = mx + w / 2 + (c.side - c.out * (phone ? 0.04 : 0.075)) * w, cy = top + w * STEP * i + h / 2, lit = 0.74 + c.out * 0.42, edge = 0.5 - centre(i) / H;
            gl.can({
              cans: tex!.cans, labels: tex!.labels, x: cx, y: mirror ? 2 * floor - cy + w * 0.012 : cy - drop, w: w * grow, h: h * grow, finish: FINISH[i % FINISH.length], turn: c.rest + c.lean - c.out * 0.16 + c.spin * Math.exp(-s * 2.5),
              label: [i / n, 1 / n, LABEL.span], look: [CAN.sin, CAN.cos, CAN.w, CAN.h], lights: [on[0] * lit * (1.12 - swing * 0.45 + edge * 0.25), on[1] * lit * (0.86 + swing * 0.45 - edge * 0.2), on[2] * (0.66 + c.out * 0.5)],
              lid: i ? 0.55 : 0, alpha: clamp(s * 9), mirror, under: i && !mirror && settled ? 0.17 : 0,
            });
          };
          put(n - 1, 0.42 * clamp((T - 0.7) * 2));
          for (let i = n - 1; i >= 0; i--) put(i);
          if (canvas.width !== d.canvas.width || canvas.height !== d.canvas.height) { canvas.width = d.canvas.width; canvas.height = d.canvas.height; }
          pen.globalCompositeOperation = "copy";
          pen.drawImage(d.canvas, 0, 0);
        };
        const over = (e: PointerEvent) => { if (e.pointerType === "mouse") hover = rows.indexOf((e.target as Element).closest("li") as HTMLElement); };
        const away = () => { hover = -1; };
        const focus = (e: FocusEvent) => { if ((e.target as Element).matches(":focus-visible")) hover = rows.indexOf((e.target as Element).closest("li") as HTMLElement); };
        const down = (e: Event) => { press = rows.indexOf((e.target as Element).closest("li") as HTMLElement); pressed = 0; };
        shelf.addEventListener("pointermove", over);
        shelf.addEventListener("pointerleave", away);
        shelf.addEventListener("focusin", focus);
        shelf.addEventListener("focusout", away);
        shelf.addEventListener("click", down);
        const early = ScrollTrigger.create({ trigger: el, start: "top 240%", once: true, onEnter: () => whenIdle(build) });
        const see = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; was = ""; }, onRefresh: () => { if (asked) measure(); } });
        gsap.ticker.add(tick);
        return () => {
          gone = true;
          gsap.ticker.remove(tick);
          [early, see].forEach((x) => x.kill());
          shelf.removeEventListener("pointermove", over);
          shelf.removeEventListener("pointerleave", away);
          shelf.removeEventListener("focusin", focus);
          shelf.removeEventListener("focusout", away);
          shelf.removeEventListener("click", down);
          delete el.dataset.gl;
          canvas.removeAttribute("style");
          hall.removeAttribute("style");
        };
      });
    },
    { scope: root, dependencies: [key] },
  );

  if (!n) return null;
  const now = projects[Math.min(front, n - 1)], show = sourceOf(now);
  return (
    <section ref={root} id="index" data-scene="index" className="index" style={{ "--n": n } as CSSProperties} aria-labelledby="index-title">
      <picture className="hall">
        <source media="(max-width: 860px)" srcSet="/set/hall-tall.webp" />
        <img src="/set/hall-wide.webp" alt="" loading="lazy" decoding="async" />
      </picture>
      <div className="index-side">
        <h2 id="index-title"><Flip text="All projects" /></h2>
        {/* What is on the can in front, large: only where there is room beside the stack. */}
        <div className="print" data-tilt="" aria-hidden="true">{show && <Print key={now.id} src={show} />}</div>
        <p className="index-more"><a className="btn" data-magnet="" href={instagramUrl} target="_blank" rel="noopener noreferrer">More on Instagram</a></p>
      </div>
      <div className="archive">
        <div className="cans">
          <canvas ref={plate} aria-hidden="true" />
          <ul>
            {projects.map((p, i) => (
              <li key={p.id} style={{ "--i": i } as CSSProperties}>
                <button type="button" data-say={playable(p) ? "Play" : undefined} disabled={!playable(p)} onClick={(e) => reels.show(i, e.currentTarget.getBoundingClientRect())}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {(p.coverUrl || p.posterUrl) && <img src={p.coverUrl || p.posterUrl} alt="" loading="lazy" />}
                  <b>{p.title}</b>
                  <span>{[p.category, p.year].filter(Boolean).join(", ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Plays once the can has been in front for a moment; one film at a time, and none while a video is open. */
function PrintFilm({ src, style }: { src: string; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current!;
    if (reducedMotion() || spare() || !matchMedia("(min-width: 861px)").matches) return;
    let near = false, held = 0;
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; }, { threshold: 0.4 });
    const tick = (_: number, ms: number) => {
      held = near && reels.open < 0 ? held + Math.min(0.1, ms / 1000) : 0;
      if (held > 0.5 && v.paused) { if (!v.src) v.src = src; v.play().catch(() => {}); }
      if (!held && !v.paused) v.pause();
    };
    io.observe(v.parentElement!);
    gsap.ticker.add(tick);
    return () => { io.disconnect(); gsap.ticker.remove(tick); v.pause(); v.removeAttribute("src"); v.load(); };
  }, [src]);
  return <video ref={ref} style={style} muted loop playsInline preload="none" tabIndex={-1} />;
}

/** The film of the can in front, without sound: the finished side of the pair, or its still. */
function Print({ src }: { src: { film: string; still: string; pair: boolean } }) {
  const wide = src.pair ? { width: "200%", left: "-100%" } : undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <div className="print-in"><img src={src.still} alt="" style={wide} />{src.pair && <PrintFilm src={src.film} style={wide} />}</div>
  );
}
