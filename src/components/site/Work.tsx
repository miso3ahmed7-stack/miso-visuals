"use client";
import { useEffect, useRef, useState } from "react";
import { pairOf, parseVideo } from "@/lib/media";
import type { Project } from "@/lib/types";
import { FRAMES } from "@/lib/defaults";
import { makeClip, type Clip, type ClipSource } from "./clip";
import { AIR, limits, makeStage, strike, type Stage } from "./gl";
import { clamp, damp, gsap, isPhone, MOTION_OK, reels, scrollTo, ScrollTrigger, useGSAP, viewHeight, whenIdle } from "./motion";
import Player, { playable } from "./Player";

/** Turn of the ring that brings card `i` to the front, measured the short way round. */
const wrap = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;

/** What the ring needs of a project: one file with the raw take beside the finished edit when there is one. */
const sourceOf = (p: Project): ClipSource | null => {
  const v = parseVideo(p.videoUrl), pair = pairOf(p.videoUrl), still = p.coverUrl || p.posterUrl;
  if (pair) return { film: `${pair}.mp4`, still: `${pair}.webp`, pair: true };
  return still ? { film: v?.kind === "file" ? v.src : "", still, pair: false } : null;
};

/**
 * A ring of screens in the dark, all of it on one canvas. It turns by itself, always to the right: each reel is carried to
 * the front, plays there, and moves on as the next one arrives from the left. On its way in it passes the playhead: raw on
 * the left of that line, finished on the right of it. A hand can drag the ring, and scrolling nudges it along. Pressing the
 * reel in front opens it with sound. Without motion, or without a canvas, the same reels are a plain grid.
 */
export default function Work({ projects }: { projects: Project[] }) {
  const root = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const total = projects.length;
  const list = projects.filter(playable);
  const hit = useRef<HTMLButtonElement>(null);
  const at = open ? list.indexOf(open) : -1;
  const titles = projects.map((p) => p.title).join("\n");
  useEffect(() => void (reels.titles = titles.split("\n")), [titles]);
  useEffect(() => {
    reels.open = open ? projects.indexOf(open) : -1;
    reels.played = 0;
    if (reels.open >= 0) mark(reels.open);
  }, [open, projects]);
  /** Remember what has been watched, and fill its segment. */
  const mark = (i: number) => {
    reels.seen.add(i);
    root.current?.querySelectorAll<HTMLElement>(".rail button")[i]?.setAttribute("data-seen", "true");
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!;
        const head = el.querySelector<HTMLElement>(".work-head")!, pin = el.querySelector<HTMLElement>(".pin")!, canvas = el.querySelector<HTMLCanvasElement>(".stage")!;
        const caps = [...el.querySelectorAll<HTMLElement>(".work-cap")], line = el.querySelector<HTMLElement>(".playline")!, rail = el.querySelector<HTMLElement>(".rail")!;
        const bars = [...rail.querySelectorAll<HTMLElement>("button")], front = hit.current!, prints = [...head.querySelectorAll<HTMLElement>(".print-fly")];
        const n = total * Math.max(1, Math.ceil(8 / total)); // few projects go round twice, so the ring is always full
        const mod = (i: number) => ((i % n) + n) % n;
        let gl: Stage | null = null, clips: (Clip | null)[] = [], near = false, asked = false, drawn = false, dirty = true, lead = -1, dwell: ReturnType<typeof setTimeout>;
        let gone = false;
        const flat = () => { el.dataset.flat = ""; ScrollTrigger.refresh(); };
        /** The stage is built when the section is a screen or two away. */
        const build = () => {
          if (asked || gone) return;
          asked = true;
          gl = makeStage(canvas, () => { clips.forEach((c) => c?.free()); gl = null; flat(); });
          if (!gl) return flat();
          clips = projects.map((p) => { const s = sourceOf(p); return s && gl ? makeClip(gl, pin, s, () => { dirty = true; }) : null; });
          measure();
        };
        /* The ring: where it stands, a push it is still carrying, and a place it was told to go. */
        const ring = { cur: -0.45, w: 0, to: null as number | null, held: false, wait: false, live: false, g: 0 };
        const size = { W: 1, H: 1, h: 1, w: 1, P: 1200, cut: 0, x: 0, y: 0, Rx: 1, Rz: 1, up: 0 };
        const measure = () => {
          const phone = isPhone(), W = pin.clientWidth, H = viewHeight(), h = front.offsetHeight, w = front.offsetWidth;
          const Rx = phone ? W * 1.12 : Math.min(W * 0.58, h * 1.75);
          // The playhead stands just before the front reel.
          Object.assign(size, { W, H, h, w, P: phone ? 1000 : 1300, x: W / 2, y: front.offsetTop + h / 2, cut: W / 2 - w / 2 - Math.min(26, (W - w) * 0.09), Rx, Rz: phone ? W * 1.05 : Rx * 0.9, up: H * (phone ? 0.065 : 0.06) });
          line.style.transform = `translate3d(${size.cut}px,0,0)`;
          gl?.size();
          dirty = true;
        };
        /** Screens scrolled since the scene was pinned. */
        const into = () => clamp((scrollY - st.start) / size.H, -1, 99);
        const spot = (i: number) => {
          const d = wrap(i - ring.cur, n), away = (1 - ring.g) ** 2, a = (d / n) * Math.PI * 2 + away * 2.4, s = Math.sin(a), c = Math.cos(a);
          return { d, c, x: size.x - s * size.Rx * (1 + away), y: size.y + (c - 1) * size.up, z: (c - 1) * size.Rz - away * 1500, ry: (-s * 56 * Math.PI) / 180 };
        };
        reels.rect = (i) => {
          if (!ring.live) return null;
          const o = spot(mod(i)), k = size.P / (size.P - o.z);
          return { left: size.x + (o.x - size.x) * k - (size.w / 2) * k * Math.cos(o.ry), width: size.w * k, bottom: size.y + (size.h / 2) * k };
        };
        const paint = (now: number, ms: number) => {
          if (!gl) return;
          const cards = Array.from({ length: n }, (_, i) => ({ i, ...spot(i) })).sort((a, b) => a.z - b.z);
          const { x, y, w, h } = size, a = clamp(ring.g * 2 - 1), front_ = clips[mod(Math.round(ring.cur)) % total], calm = isPhone() ? 0.5 : 1;
          const box = front_?.boxes(w / h)[1];
          // A lamp over the front of the stage, and the colours of the reel that plays there. The nearest screens stand in front of it, so none of them is veiled.
          gl.begin(now, ms, {
            lights: [
              { kind: "beam", x: x - w * 0.75, y: y - h * 0.86, w: w * 1.7, h: h * 1.65, turn: -0.3, color: [1, 0.8, 0.54], power: AIR.beam * strike(a, 0, 3) },
              { kind: "beam", x: x + w * 0.75, y: y - h * 0.86, w: w * 1.7, h: h * 1.65, turn: 0.3, color: [0.5, 1, 0.8], power: AIR.beam * 0.8 * strike(a, 1, 3) },
              { kind: "halo", x, y, w, h, color: [0.8, 0.9, 1], power: AIR.halo * 0.35 * a },
              { kind: "pool", x, y: y + h * 0.56, w: w * 3, h: h * 0.26, color: [1, 0.78, 0.5], power: AIR.pool * 0.5 * a * calm },
              // the lamps themselves, drawn out on the wet floor
              { kind: "pool", x: x - w * 0.86, y: y + h * 0.7, w: w * 0.34, h: h * 0.5, color: [1, 0.78, 0.5], power: AIR.pool * 0.5 * a * calm },
              { kind: "pool", x: x + w * 0.86, y: y + h * 0.7, w: w * 0.34, h: h * 0.5, color: [0.4, 1, 0.74], power: AIR.pool * 0.4 * a * calm },
            ],
            spill: front_ && box ? [
              { tex: front_.tex, box, x, y, w, h, power: AIR.spill * a },
              { tex: front_.tex, box, x, y: y + h * 0.58, w: w * 1.3, h: h * 0.04, power: AIR.spill * 0.8 * a * calm, grow: 0.8 },
            ] : [],
          });
          let lamp = false;
          // Two circles of light tube, one over the ring and one in the floor under it, seen in the same perspective.
          const circle = (level: number, grow: number) => {
            const Rx = size.Rx * grow, Rz = size.Rz * grow, near = size.P / (size.P - (Rz - size.Rz)), far = size.P / (size.P + size.Rz + Rz), mid = size.P / (size.P + size.Rz);
            const a0 = y + level * near, a1 = y + level * far - size.up;
            return { kind: "ring" as const, x, y: (a0 + a1) / 2, w: Rx * 2 * mid * 1.06, h: Math.abs(a0 - a1) };
          };
          gl.light([
            { ...circle(-h * 0.62, 0.86), color: [0.3, 1, 0.62], power: AIR.ring * 0.8 * strike(a, 2, 3) },
            { ...circle(h * 0.56, 1.08), color: [0.3, 1, 0.62], power: AIR.ring * 0.6 * strike(a, 2, 3) },
          ]);
          for (const o of cards) {
            if (!lamp && o.c > 0.55) { lamp = true; gl.pour(); }
            const clip = clips[o.i % total], alpha = clamp(ring.g * 3 - (Math.abs(o.d) / n) * 1.4);
            if (!clip || !clip.tex.w || alpha <= 0.01) continue;
            const [raw, fin] = clip.boxes(size.w / size.h), q = { x: o.x, y: o.y, w: size.w, h: size.h, z: o.z, ry: o.ry, lens: size.P, eye: [size.x, size.y] as [number, number], raw: clip.tex, fin: clip.tex, rawBox: raw, finBox: fin, cut: size.cut, radius: 8 };
            const lit = 1 - Math.min(0.88, (1 - o.c) * 1.15);
            // What the floor gives back of each screen
            if (Math.abs(o.d) < 2.6) gl.draw({ ...q, y: o.y + size.h + 8, shade: lit, alpha, mirror: 0.62, plain: Math.abs(o.d) > 0.75 });
            gl.draw({ ...q, shade: lit, alpha, edge: 0.12 * lit });
          }
          gl.dust({ x, y, w: size.W * 0.6, h: size.H * 0.5, power: AIR.dust * a, shift: scrollY / size.H * 0.3 });
          drawn = true;
        };
        /** Only the reel in front plays. The next one is fetched while it does, and the rest are let go of. */
        const cast = () => {
          if (!gl) return;
          const on = mod(Math.round(ring.cur)), gap = ring.cur - Math.round(ring.cur), here = ring.live && near && reels.open < 0;
          const now = here ? on % total : -1, next = here ? (on + 1) % total : -1;
          clips.forEach((c, i) => {
            if (!c) return;
            if (i === now && gap > -0.06) c.play();
            else if (i === now || i === next) { c.pause(); if (i === next) c.rewind(); if (here && !ring.held) c.load(); } else { c.pause(); c.rewind(); c.free(); }
          });
          if (now === lead) return;
          lead = now;
          bars.forEach((b, i) => { b.dataset.on = String(i === now); b.style.removeProperty("--t"); });
          if (now >= 0) front.setAttribute("aria-label", `Play ${projects[now].title}`);
          front.disabled = now < 0 || !playable(projects[now]);
          clearTimeout(dwell);
          if (now >= 0) dwell = setTimeout(() => mark(now), 2500);
        };
        const words = () => {
          const off = ring.cur - Math.round(ring.cur), k = clamp(ring.g * 3 - 2);
          caps.forEach((cap, i) => {
            const on = i === lead ? clamp(1.5 - Math.abs(off) * 3.6) : 0;
            cap.style.opacity = on.toFixed(2);
            cap.style.visibility = on > 0 ? "visible" : "hidden";
          });
          front.style.opacity = clamp(1.4 - Math.abs(off) * 6).toFixed(2);
          line.style.opacity = rail.style.opacity = k.toFixed(2);
          rail.style.visibility = front.style.visibility = ring.live ? "visible" : "hidden";
          if (lead >= 0) bars[lead].style.setProperty("--t", (clips[lead]?.at ?? 0).toFixed(2));
        };
        let titled = -9;
        const title = (s: number) => {
          const k = clamp(s / 0.7, -1, 1);
          if (k === titled) return;
          titled = k;
          head.style.transform = `translate3d(0,0,0) scale(${(k > 0 ? 1 + k * k * 2.6 : 1 + k * 0.16).toFixed(4)})`;
          head.style.opacity = clamp(1 - (k - 0.25) * 2).toFixed(3);
          head.style.visibility = k >= 0.76 ? "hidden" : "visible";
        };
        let wasY = scrollY, wasCur = 0, still = 0;
        const turn = (_: number, ms: number) => {
          const dt = Math.min(0.05, ms / 1000), dy = scrollY - wasY;
          wasY = scrollY;
          if (!near || document.hidden || "flat" in el.dataset) return;
          const s = into(), g = clamp((s - 0.45) / 0.6);
          title(s);
          ring.g = damp(ring.g, g, 9, dt);
          ring.live = ring.g > 0.55 && !!gl;
          const was = ring.cur;
          if (ring.live && !ring.held) {
            if (ring.to !== null) {
              ring.cur = damp(ring.cur, ring.to, 4.2, dt);
              if (Math.abs(ring.to - ring.cur) < 0.012) ring.to = null;
            } else {
              ring.w *= Math.exp(-dt * 3.2);
              // Slow while a reel is in front, quick between two: about four and a half seconds each.
              const auto = reels.open >= 0 || ring.wait ? 0 : 0.64 * (0.07 + 1.6 * Math.sin(Math.PI * ring.cur) ** 2);
              ring.cur += (auto + ring.w) * dt + clamp(dy / size.H, -0.2, 0.2) * 0.45;
            }
          }
          reels.cur = ring.live ? ring.cur : -9;
          reels.flow = (ring.cur - was) / Math.max(dt, 0.008);
          cast();
          if (ring.g <= 0) { if (drawn) { gl?.begin(performance.now(), ms); drawn = false; words(); } return; }
          const film = clips.reduce((x, c) => c?.update() || x, false);
          if (!film && !dirty && ring.cur === wasCur && ring.g === g && (limits.dim || ring.g < 0.5 || (still += dt) < 0.03)) return;
          still = 0;
          dirty = false;
          wasCur = ring.cur;
          paint(performance.now(), ms);
          words();
        };
        // A hand on the ring: sideways turns it, up and down still scrolls the page.
        const grip = { id: -1, x: 0, at: 0, moved: 0, vx: 0, t: 0 };
        const down = (e: PointerEvent) => {
          grip.moved = 0;
          if (!ring.live || e.button || (e.target as Element).closest(".rail")) return;
          Object.assign(grip, { id: e.pointerId, x: e.clientX, at: ring.cur, moved: 0, vx: 0, t: performance.now() });
        };
        const drag = (e: PointerEvent) => {
          if (e.pointerId !== grip.id) return;
          const dx = e.clientX - grip.x, k = 1 / (size.h * 0.62);
          grip.moved = Math.max(grip.moved, Math.abs(dx));
          if (grip.moved < 8) return;
          if (!ring.held) { ring.held = true; ring.to = null; try { pin.setPointerCapture(e.pointerId); } catch {} }
          const t = performance.now(), next = grip.at + dx * k;
          grip.vx += ((next - ring.cur) / Math.max(0.008, (t - grip.t) / 1000) - grip.vx) * 0.4;
          grip.t = t;
          ring.cur = next;
        };
        const drop = (e: PointerEvent) => {
          if (e.pointerId !== grip.id) return;
          grip.id = -1;
          if (!ring.held) return;
          ring.held = false;
          ring.w = 0;
          ring.to = Math.round(ring.cur + clamp(grip.vx * 0.22, -1.4, 1.4));
        };
        const click = (e: MouseEvent) => { if (grip.moved > 8) { e.preventDefault(); e.stopPropagation(); grip.moved = 0; } };
        // A mouse resting on the front reel, or the keyboard being on it, holds the ring still.
        const hold = (e: PointerEvent) => { if (e.pointerType === "mouse") ring.wait = true; };
        const loose = () => { ring.wait = false; };
        const focus = () => { if (front.matches(":focus-visible")) ring.wait = true; };
        const none = (e: Event) => e.preventDefault();
        pin.addEventListener("pointerdown", down);
        pin.addEventListener("pointermove", drag);
        pin.addEventListener("pointerup", drop);
        pin.addEventListener("pointercancel", drop);
        pin.addEventListener("click", click, true);
        pin.addEventListener("dragstart", none);
        front.addEventListener("pointerenter", hold);
        front.addEventListener("pointerleave", loose);
        front.addEventListener("focus", focus);
        front.addEventListener("blur", loose);

        const come = gsap.timeline({ defaults: { ease: "power3.out", duration: 1 }, scrollTrigger: { trigger: el, start: "top 80%", end: "top -12%", scrub: 0.4 } });
        prints.forEach((m, i) => come.fromTo(m, { xPercent: [-260, 260, 0][i % 3], yPercent: i % 3 === 2 ? -260 : 0, rotation: [-14, 14, 0][i % 3] }, { xPercent: 0, yPercent: 0, rotation: [-3, 3, 0][i % 3] }, i * 0.09));
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onRefresh: measure });
        const early = ScrollTrigger.create({ trigger: el, start: "top 260%", once: true, onEnter: () => whenIdle(build) });
        const see = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { near = x.isActive; dirty = true; if (!near) { reels.cur = -9; ring.live = false; cast(); } } });
        measure();
        title(into());
        words();
        gsap.ticker.add(turn);
        /** Bring a project to the front, the short way round. */
        const bring = (i: number) => {
          const at = ring.cur, card = ((i % total) + total) % total;
          let best = Infinity;
          for (let k = Math.floor(at) - n; k <= at + n; k++) if (((k % total) + total) % total === card && Math.abs(k - at) < Math.abs(best - at) - 0.01) best = k;
          ring.to = best;
          ring.w = 0;
        };
        reels.go = (i) => {
          const y = st.start + size.H * 1.2;
          if (scrollY < y - size.H * 0.12 || scrollY > st.end) scrollTo(y);
          bring(i);
        };
        return () => {
          gone = true;
          clearTimeout(dwell);
          pin.removeEventListener("pointerdown", down);
          pin.removeEventListener("pointermove", drag);
          pin.removeEventListener("pointerup", drop);
          pin.removeEventListener("pointercancel", drop);
          pin.removeEventListener("click", click, true);
          pin.removeEventListener("dragstart", none);
          front.removeEventListener("pointerenter", hold);
          front.removeEventListener("pointerleave", loose);
          front.removeEventListener("focus", focus);
          front.removeEventListener("blur", loose);
          gsap.ticker.remove(turn);
          [st, early, see].forEach((x) => x.kill());
          come.kill();
          reels.cur = -9;
          reels.rect = () => null;
          clips.forEach((c) => c?.dispose());
          gl?.dispose();
          [head, rail, line, front, ...caps].forEach((x) => x.removeAttribute("style"));
        };
      });
    },
    { scope: root, dependencies: [total] },
  );

  if (!total) return null;
  const show = (p: Project) => {
    setOpen(p);
    dialog.current?.showModal();
  };
  reels.show = (i) => show(projects[i]);
  return (
    <section ref={root} id="work" data-scene="tunnel" className="work" aria-labelledby="work-title">
      <div className="pin">
        <div className="work-head">
          <div className="prints" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {FRAMES.slice(0, 8).map((f, i) => <img key={f} className={`print-fly pf-${i}`} src={f} alt="" loading="lazy" decoding="async" />)}
          </div>
          <h2 id="work-title">Selected work</h2>
        </div>
        <canvas className="stage" aria-hidden="true" />
        <button ref={hit} type="button" className="hit" data-say="Play" onClick={() => { const i = Math.round(reels.cur); if (reels.cur > -5) show(projects[((i % total) + total) % total]); }}>
          <span className="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>Play with sound</span>
        </button>
        <ul className="flat">
          {projects.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => show(p)} disabled={!playable(p)} aria-label={`Play ${p.title}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {(p.coverUrl || p.posterUrl) && <img src={p.coverUrl || p.posterUrl} alt="" loading="lazy" decoding="async" />}
              </button>
              <h3>{p.title}</h3>
              <p>{p.description}</p>
            </li>
          ))}
        </ul>
        <span className="playline" aria-hidden="true"><svg viewBox="0 0 24 30"><path d="M2 0h20a2 2 0 0 1 2 2v15L12 30 0 17V2a2 2 0 0 1 2-2z" /></svg></span>
        <ol className="rail" aria-label="Videos">
          {projects.map((p, i) => <li key={p.id}><button type="button" onClick={() => reels.go(i)} aria-label={`Go to ${p.title}, ${i + 1} of ${total}`}><i /></button></li>)}
        </ol>
        <div className="work-caps">
          {projects.map((p) => (
            <div key={p.id} className="work-cap">
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              <p className="meta">{[p.category, p.year].filter(Boolean).join(", ")}</p>
            </div>
          ))}
        </div>
      </div>
      <dialog ref={dialog} className="screening" aria-label={open?.title ?? "Player"} onClose={() => setOpen(null)} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        {open && (
          <div className="screening-in">
            <div className="screening-bar">
              <p aria-live="polite">{open.title} <span>{at + 1} of {list.length}</span></p>
              {at > 0 && <button type="button" className="btn" onClick={() => setOpen(list[at - 1])}>Previous</button>}
              {at < list.length - 1 && <button type="button" className="btn btn-lit screening-next" onClick={() => setOpen(list[at + 1])}>Next video</button>}
              <button type="button" className="btn" onClick={() => dialog.current?.close()}>Close</button>
            </div>
            <div className="screen"><Player key={open.id} item={open} onProgress={(k) => void (reels.played = k)} onEnded={() => at < list.length - 1 && setOpen(list[at + 1])} /></div>
          </div>
        )}
      </dialog>
    </section>
  );
}
