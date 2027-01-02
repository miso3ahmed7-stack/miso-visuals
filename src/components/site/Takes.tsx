"use client";
import { useRef, useState, type CSSProperties } from "react";
import { pairOf, parseInstagram } from "@/lib/media";
import type { Comparison } from "@/lib/types";
import { makeClip, type Clip } from "./clip";
import Flip from "./Flip";
import { AIR, makeStage, strike, tube, type Box, type Light, type Stage } from "./gl";
import { backdrop, type Backdrop } from "./set";
import { asleep, clamp, damp, gsap, isPhone, MOTION_OK, reels, scrollTo, ScrollTrigger, tilt, useGSAP, viewHeight, whenIdle } from "./motion";

const ease = (k: number) => { const x = clamp(k); return x * x * (3 - 2 * x); };
/** Seconds after a take arrives: it stands raw, the cut runs over it, the finished edit is held, then the line waits for a hand. */
const SHOW = { raw: 0.5, cut: 2.1, hold: 3.1, rest: 4 };
/** How far the finished picture stands in front of the raw one, in pixels. */
const LIFT = 30;

/**
 * Every raw take and its finished edit on the sides of a turning block. The scene is pinned and each project has its own
 * stop, so nobody scrolls past with only the first one seen: a swipe brings exactly one. Each arrives raw and is cut to
 * its finished edit in front of the viewer; the line can then be dragged by hand.
 */
export default function Takes({ items, videos, flat }: { items: Comparison[]; videos: string[]; /** Called where there is no canvas to draw on. */ flat: () => void }) {
  const root = useRef<HTMLElement>(null);
  const [i, setI] = useState(0);
  const n = items.length, item = items[i];
  const full = videos.indexOf(item.afterVideoUrl), ig = parseInstagram(item.instagramUrl);
  const go = useRef<(i: number) => void>(() => {});

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
        const pin = q(".pin"), canvas = q<HTMLCanvasElement>(".stage"), mon = q(".monitor"), blade = q(".blade"), hand = q<HTMLInputElement>(".monitor input"), foot = q(".monitor-foot");
        const caps = [...el.querySelectorAll<HTMLElement>(".take-cap")], tags = [...el.querySelectorAll<HTMLElement>(".tags span")], bars = [...el.querySelectorAll<HTMLElement>(".picker button")];
        const takes = items.map(() => ({ x: 100, t: 0, done: false, held: false, idle: 0 }));
        const clips: ({ raw: Clip; fin: Clip } | null)[] = items.map(() => null);
        let studio: Backdrop | null = null, gl: Stage | null = null, near = false, asked = false, gone = false, lead = -1, at = 0, g = 0, t = 0, lean = 0, yaw = 0, swing = 0, rest = 0, held = -1, seen = "", run = 1;
        const size = { H: 1, step: 1, x: 0, y: 0, w: 1, h: 1, P: 1200 };
        const measure = () => {
          let x = 0, y = 0;
          for (let e: HTMLElement | null = mon; e && e !== pin; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
          Object.assign(size, { H: viewHeight(), step: run / Math.max(1, n - 1), w: mon.offsetWidth, h: mon.offsetHeight, x: x + mon.offsetWidth / 2, y: y + mon.offsetHeight / 2, P: isPhone() ? 1000 : 1500 });
          gl?.size();
        };
        /** Pictures are fetched for the side in front and its neighbours only. */
        const ready = (k: number) => {
          const j = ((k % n) + n) % n;
          if (clips[j] || !gl) return clips[j];
          const c = items[j], pair = pairOf(c.afterVideoUrl);
          const one = (film: string, still: string, both: boolean) => makeClip(gl!, pin, { film, still, pair: both }, () => {});
          const fin = pair ? one(`${pair}.mp4`, `${pair}.webp`, true) : one("", c.afterPosterUrl, false);
          return (clips[j] = { fin, raw: pair ? fin : one("", c.beforePosterUrl, false) });
        };
        const build = () => {
          if (asked || gone) return;
          asked = true;
          gl = makeStage(canvas, () => { gl = null; flat(); });
          if (!gl) return flat();
          studio = backdrop(gl, "takes");
          for (const k of [0, 1, -1, -2]) ready(k);
          measure();
        };
        const cast = (front: number, off: number, here: boolean) => {
          const now = here && Math.abs(off) < 0.3 ? front : -1;
          clips.forEach((c, j) => {
            if (!c) return;
            if (j === now && reels.open < 0) c.fin.play();
            else if (here && (j === front || j === front + 1)) { c.fin.pause(); c.fin.load(); if (j !== front) c.fin.rewind(); }
            else { c.fin.pause(); c.fin.rewind(); c.fin.free(); }
          });
          if (front === lead) return;
          lead = front;
          setI(front);
          hand.value = String(takes[front].x);
        };
        /** The performance of a take, once: raw, cut, finished. */
        const perform = (front: number, off: number, dt: number) => {
          const o = takes[front];
          // Left alone in the middle, the line stirs once: it can be dragged.
          if (o.done && !o.held && o.idle < 9 && Math.abs(off) < 0.05) { o.idle += dt; const q = o.idle - 1.1; if (q > 0 && q < 1.5) { o.x = 50 + Math.sin(q * 6.3) * 11 * Math.sin((q / 1.5) * Math.PI); hand.value = o.x.toFixed(1); } }
          takes.forEach((x, j) => { if (j !== front && !x.done && x.t) { if (x.t > SHOW.raw + 0.5) x.done = true; else x.t = 0; x.x = x.done ? 50 : 100; } });
          if (o.done || g < 0.9 || Math.abs(off) > 0.3) return;
          o.t += dt;
          o.x = o.t < SHOW.hold ? 100 - 97 * ease((o.t - SHOW.raw) / (SHOW.cut - SHOW.raw)) : 3 + 47 * ease((o.t - SHOW.hold) / (SHOW.rest - SHOW.hold));
          if (o.t >= SHOW.rest) o.done = true;
          hand.value = o.x.toFixed(1);
        };
        /** A point of the block, `lx` along a side turned by `a` and `up` in front of it. */
        const spot = (a: number, lx: number, up: number, z: number) => {
          const R = size.w / 2 + up, X = Math.sin(a) * R + lx * Math.cos(a), Z = Math.cos(a) * R - lx * Math.sin(a) - size.w / 2 + z;
          return { x: size.x + X, z: Z, sx: size.x + (X * size.P) / (size.P - Z) };
        };
        const paint = (front: number, off: number, ms: number) => {
          if (!gl) return;
          const { x, y, w, h, P } = size, away = (1 - g) ** 2;
          const cur = front + off - away * 3, z = -away * 1500 - Math.sin(Math.PI * Math.min(1, Math.abs(off) * 2)) * w * 0.35 - Math.abs(off) * w * 0.3, sweep = !takes[front].done && takes[front].t > SHOW.raw && takes[front].t < SHOW.cut;
          const lit = clamp(g * 2 - 1), busy = Math.min(1, Math.abs(off) * 2.4), GREEN: Light["color"] = [0.25, 1, 0.58], c0 = clips[front]?.fin, calm = isPhone() ? 0.55 : 1;
          // The room takes the colours of whatever is on the block: the finished ones as they are uncovered.
          const box = c0?.boxes(w / h)[takes[front].x > 60 ? 0 : 1];
          gl.begin(performance.now(), ms, {
            lights: [
              { kind: "beam", x: x - w * 0.8, y: y - h * 0.9, w: w * 1.8, h: h * 1.7, turn: -0.3 + Math.sin(t * 0.3) * 0.04, color: [1, 0.8, 0.54], power: AIR.beam * 0.5 * strike(lit, 0, 3) },
              { kind: "beam", x: x + w * 0.8, y: y - h * 0.9, w: w * 1.8, h: h * 1.7, turn: 0.3 + Math.sin(t * 0.3) * 0.04, color: [0.5, 1, 0.8], power: AIR.beam * 0.45 * strike(lit, 1, 3) },
              { kind: "halo", x, y, w, h, color: [0.45, 1, 0.72], power: AIR.halo * 0.6 * (0.2 + 0.8 * (1 - takes[front].x / 100)) * lit * (1 - Math.abs(off)) },
              { kind: "pool", x, y: y + h * 0.56, w: w * 3, h: h * 0.24, color: [0.7, 1, 0.82], power: AIR.pool * 0.6 * lit * calm },
            ],
            spill: c0 && box ? [
              { tex: c0.tex, box, x, y, w: w * 1.05, h, power: AIR.spill * lit },
              { tex: c0.tex, box, x, y: y + h * 0.56, w: w * 1.3, h: h * 0.04, power: AIR.spill * 0.8 * lit * calm, grow: 0.8 },
            ] : [],
          });
          // The lamps of the studio strike as the block arrives.
          studio?.draw(x - yaw * 26, y, h, strike(lit, 1, 2) * (0.92 + busy * 0.08));
          gl.pour();
          if (!studio?.ready) gl.light([
            { kind: "ring", x, y: y - h * 0.6, w: w * 2.3, h: w * 0.42, color: GREEN, power: AIR.ring * (0.7 + busy * 0.5) * strike(lit, 2, 3) * calm },
            { kind: "ring", x, y: y + h * 0.53, w: w * 2.1, h: w * 0.4, color: GREEN, power: AIR.ring * (0.55 + busy * 0.5) * strike(lit, 2, 3) },
          ]);
          // Sides that face the viewer, the most turned away first.
          const sides = [];
          for (let k = Math.floor(cur) - 1; k <= Math.ceil(cur) + 1; k++) {
            if (k >= n) continue;
            const a = ((k - cur) * Math.PI) / 2 + yaw;
            if (spot(a, w / 2, 0, z).sx - spot(a, -w / 2, 0, z).sx > 1 && Math.abs(a) < 1.9) sides.push({ k, a });
          }
          sides.sort((p, r) => Math.abs(r.a) - Math.abs(p.a));
          let edge = 0;
          for (const { k, a } of sides) {
            const c = ready(k);
            if (!c || !c.fin.tex.w || !c.raw.tex.w) continue;
            const j = ((k % n) + n) % n, o = takes[j], live = k === front;
            // Coming or going, a take that has been cut shows its finished side whole.
            const cutAt = k < 0 ? 0 : (o.done ? o.x * (1 - clamp(Math.abs(off) * 3.4)) : o.x) / 100;
            const [raw, r0] = c.raw.boxes(w / h), [, fin] = c.fin.boxes(w / h), shade = 1 - Math.min(0.72, (1 - Math.cos(a)) * 0.95), alpha = clamp(g * 3);
            const up = LIFT * clamp((1 - cutAt) * 6) * clamp(cutAt * 8), base = { y, h, ry: a, lens: P, eye: [x, y] as [number, number], shade, alpha, radius: 8 };
            const both = { raw: c.raw.tex, fin: c.fin.tex, rawBox: raw, finBox: fin };
            const s0 = spot(a, 0, 0, z), fw = w * (1 - cutAt), s1 = spot(a, (w * cutAt) / 2, up, z), line = spot(a, w * (cutAt - 0.5), up, z).sx;
            // The platform gives back only the foot of the block: its edge is a hand's width in front of it.
            const foot = 0.2, low = (b: Box): Box => [b[0], b[1] + b[3] * (1 - foot), b[2], b[3] * foot];
            if (studio?.ready) gl.draw({ ...base, ...both, rawBox: low(raw), finBox: low(fin), h: h * foot, radius: 0, y: y + (h * (1 + foot)) / 2 + 5, x: s0.x, z: s0.z, w, cut: line, mirror: 0.85, plain: true });
            else gl.draw({ ...base, ...both, y: y + h + 8, x: s0.x, z: s0.z, w, cut: line, mirror: 0.5 });
            if (cutAt > 0.002) gl.draw({ ...base, raw: c.raw.tex, fin: c.raw.tex, rawBox: raw, finBox: pairOf(items[j].afterVideoUrl) ? raw : r0, x: s0.x, z: s0.z, w, cut: 1e5, edge: 0.1 * shade });
            if (fw > 1) gl.draw({ ...base, ...both, finBox: [fin[0] + fin[2] * cutAt, fin[1], fin[2] * (1 - cutAt), fin[3]], x: s1.x, z: s1.z, w: fw, cut: -9, edge: 0.16 * shade });
            if (live) edge = line;
          }
          // Light tubes along the edges of the block; they flare while it turns.
          const lines: Light[] = [], at_ = (a: number, lx: number) => { const s = spot(a, lx, 3, z), k = P / (P - s.z); return { x: s.sx, a: y - (h / 2 + 3) * k, b: y + (h / 2 + 3) * k }; };
          for (const { a } of sides) {
            const l = at_(a, -w / 2), r = at_(a, w / 2), pw = lit * (0.28 + busy * 0.8) * clamp(Math.cos(a) + 0.35);
            lines.push(tube(l.x, l.a, r.x, r.a, GREEN, pw), tube(l.x, l.b, r.x, r.b, GREEN, pw), tube(l.x, l.a, l.x, l.b, GREEN, pw), tube(r.x, r.a, r.x, r.b, GREEN, pw));
          }
          gl.light(lines);
          gl.dust({ x, y, w: w * 1.9, h: h * 0.8, power: AIR.dust * lit, shift: (front + off) * 0.22 });
          const show = clamp(1 - Math.abs(off) * 5) * clamp(g * 5 - 4) * clamp((100 - takes[front].x) * 0.5);
          if (sweep) gl.light([{ kind: "halo", x: edge, y, w: 4, h, color: GREEN, power: 0.8 }, { kind: "streak", x: edge, y: y - h * 0.18, w: w * 3.4, h: h * 0.36, color: GREEN, power: 0.85 }]);
          blade.style.transform = `translate3d(${(edge - x + w / 2).toFixed(1)}px,0,0)`;
          blade.style.opacity = show.toFixed(2);
          blade.dataset.held = String(takes[front].done);
        };
        const words = (front: number, off: number) => {
          const key = `${front}${off.toFixed(3)}${g.toFixed(2)}${takes[front].x.toFixed(0)}`;
          if (key === seen) return;
          seen = key;
          caps.forEach((c, j) => {
            const d = j - front - off, on = clamp(1.25 - Math.abs(d) * 3);
            c.style.visibility = on > 0 ? "visible" : "hidden";
            c.style.opacity = on.toFixed(3);
            c.style.transform = on > 0 && on < 1 ? `perspective(700px) translate3d(0,${(d * 90).toFixed(1)}px,0) rotateX(${(d * -80).toFixed(1)}deg)` : "none";
          });
          const k = takes[front].x / 100, near_ = clamp(1 - Math.abs(off) * 3) * clamp(g * 4 - 3);
          tags[0].style.opacity = (near_ * (0.3 + 0.7 * clamp(k * 2.2))).toFixed(2);
          tags[1].style.opacity = (near_ * (0.3 + 0.7 * clamp((1 - k) * 2.2))).toFixed(2);
          foot.style.opacity = clamp(g * 3 - 2).toFixed(2);
          bars.forEach((b, j) => b.style.setProperty("--k", clamp(front + off - j + 1).toFixed(3)));
        };
        const tick = (_: number, ms: number) => {
          if (!near || asleep()) return;
          const dt = Math.min(0.05, ms / 1000), s = (scrollY - st.start) / size.H, to = clamp((scrollY - st.start) / size.step, 0, n - 1);
          t += dt;
          at = Math.abs(to - at) > 1.6 ? to : damp(at, to, 10, dt);
          g = damp(g, clamp((s + 0.7) / 0.62), 9, dt);
          // The block rests squarely on every stop and turns between two.
          const a = Math.floor(at), f = at - a, turned = a + (f < 0.5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2), front = Math.min(n - 1, Math.round(turned)), off = turned - front;
          lean = damp(lean, (takes[front].x - 50) * 0.0022, 6, dt);
          swing = damp(swing, tilt.x, 4, dt);
          yaw = Math.sin(t * 0.55) * 0.085 + lean + swing * 0.14;
          perform(front, off, Math.min(0.3, ms / 1000)); // by the clock, so it is no slower on a slow phone
          cast(front, off, g > 0.3);
          clips.forEach((c) => c?.fin.update());
          ready(front + 1);
          // At rest thirty pictures a second show the same: the film has no more, and the block only breathes.
          rest += dt;
          if (Math.abs(off) < 0.002 && takes[front].done && g > 0.995 && Math.abs(swing - tilt.x) < 0.03 && takes[front].x === held && rest < 0.03) return;
          rest = 0;
          held = takes[front].x;
          paint(front, off, ms);
          words(front, off);
        };
        const pull = () => { if (lead < 0) return; const o = takes[lead]; o.done = o.held = true; o.x = +hand.value; };
        hand.addEventListener("input", pull);
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onRefresh: (x) => { run = x.end - x.start; measure(); } });
        const early = ScrollTrigger.create({ trigger: el, start: "top 240%", once: true, onEnter: () => whenIdle(build) });
        const see = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { near = x.isActive; if (!near) clips.forEach((c) => { c?.fin.pause(); c?.fin.free(); }); } });
        // One swipe, one project. Set well before the scene arrives, because where a swipe ends is decided as it begins.
        const hold = ScrollTrigger.create({ trigger: el, start: "top 220%", end: "bottom -60%", onToggle: (x) => document.documentElement.toggleAttribute("data-stops", x.isActive) });
        measure();
        go.current = (k) => scrollTo(st.start + size.step * k);
        gsap.ticker.add(tick);
        return () => {
          gone = true;
          gsap.ticker.remove(tick);
          hand.removeEventListener("input", pull);
          document.documentElement.removeAttribute("data-stops");
          [st, early, see, hold].forEach((x) => x.kill());
          clips.forEach((c) => { c?.fin.dispose(); if (c && c.raw !== c.fin) c.raw.dispose(); });
          gl?.dispose();
          [blade, foot, ...caps, ...tags].forEach((x) => x.removeAttribute("style"));
        };
      });
    },
    { scope: root, dependencies: [n] },
  );

  return (
    <section ref={root} id="before-after" data-scene="viewer" className="viewer takes" style={{ "--n": n } as CSSProperties} aria-labelledby="ba-title">
      {items.map((c, k) => <i key={c.id} className="stop" style={{ "--i": k } as CSSProperties} aria-hidden="true" />)}
      <div className="pin">
        <canvas className="stage" aria-hidden="true" />
        <i className="scrim" aria-hidden="true" />
        <h2 id="ba-title"><Flip text="Raw take, finished edit" /></h2>
        <ul className="picker">
          {items.map((c, k) => <li key={c.id}><button type="button" aria-pressed={k === i} onClick={() => go.current(k)}><span>{c.title}</span></button></li>)}
        </ul>
        <div className="monitor-wrap">
          <p className="tags" aria-hidden="true"><span>{item.beforeLabel}</span><span>{item.afterLabel}</span></p>
          <div className="monitor">
            <span className="blade" aria-hidden="true"><i /></span>
            <input type="range" min="0" max="100" step="0.5" defaultValue="100" aria-label={`${item.title}: reveal ${item.beforeLabel} or ${item.afterLabel}`} />
          </div>
        </div>
        <div className="take-caps">
          {items.map((c) => <div key={c.id} className="take-cap"><h3>{c.title}</h3><p>{c.description}</p></div>)}
        </div>
        <div className="monitor-foot">
          {full >= 0 && <button type="button" className="btn btn-lit" onClick={() => reels.show(full, root.current?.querySelector(".monitor")?.getBoundingClientRect())}>Play with sound</button>}
          {ig && <a className="btn" href={ig.permalink} target="_blank" rel="noopener noreferrer">Watch on Instagram</a>}
          <p aria-live="polite"><span className="sr">{item.title}, </span>{i + 1} of {n}</p>
        </div>
      </div>
    </section>
  );
}
