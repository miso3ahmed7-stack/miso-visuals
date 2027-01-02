"use client";
import { useEffect, useRef, useState } from "react";
import type { Project } from "@/lib/types";
import { cutsOf, filmSlug, parseVideo } from "@/lib/media";
import { drawEdit, FPS, loadEdit, LOOK, type Reel } from "./edit";
import { clamp, damp, gsap, reducedMotion, reels } from "./motion";
import Player, { playable } from "./Player";

type Doing = { play: boolean; mute: boolean; raw: boolean; /** The browser would only start it without sound. */ hushed: boolean; copied: boolean };
type Acts = Record<"tap" | "toggle" | "back" | "next" | "raw" | "sound" | "full" | "share" | "close", () => void>;
const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
const code = (f: number) => [f / FPS / 3600, (f / FPS / 60) % 60, (f / FPS) % 60, f % FPS].map(two).join(":");
const LANES = ["titles", "graphics", "motion", "shots", "sound"] as const;

/**
 * Where a film is watched: the picture, and under it the timeline of that very edit, its cuts, titles, graphics and sound
 * running in step with it. Dragging the timeline scrubs the film; "Raw take" brings in the untouched footage beside a line.
 * In the hand the film comes forward by itself once it has been left alone, and the next one is a swipe away. Films from
 * YouTube, Vimeo or Instagram keep their own player in the same room.
 */
export default function Screening({ projects, raws, brand, start, home }: {
  projects: Project[]; /** Raw takes by the address of the finished film. */ raws: Record<string, string>; brand: string;
  /** On a film's own page: the one that opens by itself, and where closing leads. */ start?: number; home?: string;
}) {
  const root = useRef<HTMLDialogElement>(null);
  const act = useRef<Acts | null>(null);
  const [now, setNow] = useState<Project | null>(null);
  const [is, setIs] = useState<Doing>({ play: false, mute: false, raw: false, hushed: false, copied: false });
  const list = projects.filter(playable);
  const key = list.map((p) => p.id + p.videoUrl).join("|");

  useEffect(() => {
    const el = root.current!, $ = <T extends Element = HTMLElement>(q: string) => el.querySelector<T>(q)!;
    const film = $(".sc-film"), roll = $(".sc-roll"), line = $(".sc-line"), strip = $(".sc-strip"), head = $(".sc-head"), thin = $(".sc-thin"), codes = [...el.querySelectorAll<HTMLElement>(".sc-tc")], names = [$(".sc-live b"), $(".sc-live span")];
    const v = $<HTMLVideoElement>(".sc-fin"), r = $<HTMLVideoElement>(".sc-rawtake"), cover = $<HTMLImageElement>(".sc-cover"), above = $<HTMLImageElement>(".sc-above"), below = $<HTMLImageElement>(".sc-below");
    const ghost = $<HTMLCanvasElement>(".sc-ghost"), plate = $<HTMLCanvasElement>(".sc-strip canvas"), air = $<HTMLCanvasElement>(".sc-air"), pos = $<HTMLInputElement>(".sc-pos"), split = $<HTMLInputElement>(".sc-split");
    const pen = plate.getContext("2d")!, glow = air.getContext("2d")!, files = projects.filter(playable), face = getComputedStyle(el).fontFamily;
    let live = false, isFile = false, n = -1, cur: Project | null = null, reel: Reel | null = null;
    /** Frame under the playhead, how many there are, and how long this timeline has been up. */
    let T = 0, frames = 900, age = 0, px = 1, W = 1, sharp = 1, hand = true, was = "", beat = 0;
    /** The timeline leads the film while it is dragged, glides on, or runs to a place that was pressed. */
    let grab: { x: number; t: number; far: number; at: number } | null = null, lead = false, speed = 0, to: number | null = null, resume = false;
    let rawOn = false, cut = 0, hold = 50, near = false, idle = 0, rolling = false, moved = false, told = false;
    let place = { x: 0, y: 0, s: 1 }, cover_: ReturnType<typeof setTimeout>;
    const tell = (x: Partial<Doing>) => setIs((q) => ({ ...q, ...x }));
    const look = () => LOOK[hand || el.clientHeight < 560 ? "hand" : "desk"];
    const drop = (x: HTMLVideoElement) => { x.pause(); x.removeAttribute("src"); x.load(); };
    const shot = (img: HTMLImageElement, p?: Project) => { const s = p && (p.posterUrl || p.coverUrl); if (s) img.src = s; else img.removeAttribute("src"); };
    const at = (p: { x: number; y: number; s: number }) => `translate3d(${p.x}px,${p.y}px,0) scale(${p.s})`;
    const put = () => { film.style.transform = near || !hand ? "" : at(place); el.dataset.near = String(near); };

    const measure = () => {
      if (!live) return;
      const w = el.clientWidth, h = el.clientHeight;
      hand = w < h * 0.8;
      el.dataset.hand = String(hand);
      el.dataset.low = String(h < 560);
      const L = look(), d = (sharp = Math.min(devicePixelRatio || 1, 2.5));
      strip.style.height = `${L.total}px`;
      W = strip.clientWidth;
      plate.width = Math.round(W * d);
      plate.height = Math.round(L.total * d);
      pen.setTransform(d, 0, 0, d, 0, 0);
      if (hand) {
        // Laid out as large as it gets, and drawn smaller while the timeline is beside it
        const big = Math.min(h, (w * 16) / 9), bw = (big * 9) / 16, left = (w - bw) / 2, top = (h - big) / 2, free = h - L.total - 32, tall = Math.min(free, ((w - 88) * 16) / 9), ft = 10 + (free - tall) / 2;
        Object.assign(film.style, { width: `${bw}px`, height: `${big}px`, left: `${left}px`, top: `${top}px` });
        place = { s: tall / big, x: 12 - left, y: ft - top };
        for (const [k, q] of [["--fw", (tall * 9) / 16], ["--fh", tall], ["--ft", ft]] as const) el.style.setProperty(k, `${q.toFixed(1)}px`);
      } else {
        film.removeAttribute("style");
        place = { x: 0, y: 0, s: 1 };
        near = false;
      }
      px = hand ? 62 / FPS : (W - 2) / frames;
      was = "";
      put();
    };
    const play = () => {
      v.play().catch((e: DOMException) => {
        if (e.name !== "NotAllowedError" || v.muted) return;
        v.muted = true;
        tell({ hushed: true });
        v.play().catch(() => {});
      });
    };
    const beside = () => { shot(above, files[n - 1]); shot(below, files[n + 1]); };
    const load = (p: Project) => {
      const src = parseVideo(p.videoUrl);
      cur = p;
      n = files.indexOf(p);
      isFile = src?.kind === "file";
      el.dataset.kind = isFile ? "film" : "embed";
      reel = null;
      [T, age, speed, idle, cut, hold, was] = [0, 0, 0, 0, 0, 50, ""];
      [grab, to, lead, rawOn] = [null, null, false, false];
      drop(r);
      setNow(p);
      tell({ raw: false });
      reels.open = projects.indexOf(p);
      reels.played = 0;
      reels.seen.add(reels.open);
      document.querySelectorAll(".rail button")[reels.open]?.setAttribute("data-seen", "true");
      if (home) history.replaceState(null, "", `/film/${filmSlug(p)}`);
      if (src?.kind !== "file") return drop(v);
      shot(cover, p);
      cover.style.opacity = "1";
      v.src = src.src;
      if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(shown);
      play();
      void loadEdit(cutsOf(p.videoUrl)).then((x) => {
        if (cur !== p || !live) return;
        reel = x;
        el.dataset.plain = String(!x);
        if (x) frames = x.edit.frames;
        age = 0;
        measure();
        if (files[n + 1]) void loadEdit(cutsOf(files[n + 1].videoUrl));
      });
    };
    const shown = () => { cover.style.opacity = "0"; };
    const toggle = () => { if (!isFile) return; if (lead) { resume = !resume; return; } if (v.paused) { if (v.ended) v.currentTime = 0; play(); } else v.pause(); };
    /** The next film rolls in from below, the one before from above; the picture that leaves is kept as a still, so the new film can already start behind it. */
    const go = (d: number) => {
      const p = files[n + d];
      if (!p || rolling) return;
      if (reducedMotion() || !isFile || parseVideo(p.videoUrl)?.kind !== "file") { gsap.set(roll, { y: 0, yPercent: 0 }); load(p); beside(); measure(); return; }
      rolling = true;
      ghost.width = 360;
      ghost.height = 640;
      try { ghost.getContext("2d")!.drawImage(cover.style.opacity === "1" ? cover : v, 0, 0, 360, 640); } catch {}
      ghost.style.visibility = "visible";
      load(p);
      gsap.to(roll, { y: 0, yPercent: -100 * d, duration: 0.5, ease: "power3.out", onComplete: () => { gsap.set(roll, { yPercent: 0 }); ghost.style.visibility = "hidden"; rolling = false; beside(); } });
    };
    const seek = (f: number) => {
      if (!isFile) return;
      if (!lead) { resume = !v.paused; lead = true; v.pause(); }
      speed = 0;
      to = clamp(Math.round(f), 0, frames - 1);
    };
    const shots = () => [0, ...(reel?.edit.cuts ?? []), frames];
    const raw = () => {
      const src = cur && raws[cur.videoUrl];
      if (!src) return;
      rawOn = !rawOn;
      idle = 0;
      tell({ raw: rawOn });
      if (!rawOn) return;
      if (near) { near = false; put(); }
      r.src = src;
      r.currentTime = v.currentTime;
      if (!v.paused) r.play().catch(() => {});
    };
    const sound = () => { v.muted = !v.muted; tell({ hushed: false }); };
    const full = () => {
      const room = $(".sc") as HTMLElement;
      if (document.fullscreenElement) void document.exitFullscreen();
      else room.requestFullscreen?.().catch(() => {});
      if (hand) { near = true; put(); }
    };
    /** Phones hand the address to whatever the visitor sends things with; elsewhere it is copied. */
    const share = async () => {
      if (!cur) return;
      const url = `${location.origin}/film/${filmSlug(cur)}`;
      try {
        if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: `${cur.title} | ${brand}`, url });
        await navigator.clipboard.writeText(url);
        tell({ copied: true });
        setTimeout(() => tell({ copied: false }), 2000);
      } catch {}
    };
    const close = () => {
      if (!live || "out" in el.dataset) return;
      if (reducedMotion()) return el.close();
      el.dataset.out = "";
      clearTimeout(cover_);
      reels.covered = false;
      setTimeout(() => el.close(), 230);
    };
    const closed = () => {
      live = false;
      clearTimeout(cover_);
      reels.covered = false;
      delete el.dataset.out;
      drop(v);
      drop(r);
      cur = null;
      reels.open = -1;
      reels.pace = 0;
      setNow(null);
      tell({ raw: false, hushed: false });
      if (document.fullscreenElement) void document.exitFullscreen();
      if (home) location.assign(home);
    };
    act.current = { tap: () => { if (moved) return void (moved = false); if (hand && near) { near = false; idle = 0; put(); } else toggle(); }, toggle, back: () => go(-1), next: () => go(1), raw, sound, full, share: () => void share(), close };
    reels.ready = playable(projects[0] ?? { videoUrl: "", instagramUrl: "" });
    reels.show = (k, from) => {
      const p = projects[k];
      if (!p || !playable(p)) return;
      // Started inside the press itself: phones only allow sound from there.
      live = true;
      near = false;
      if (!el.open) el.showModal();
      el.focus({ preventScroll: true });
      measure();
      load(p);
      beside();
      cover_ = setTimeout(() => { reels.covered = live; }, 460);
      if (reducedMotion()) return;
      // It grows out of whatever was pressed
      const b = film.getBoundingClientRect(), left = b.left - place.x, top = b.top - place.y, bw = b.width / place.s, f = from?.width ? from : { left: innerWidth * 0.3, top: innerHeight * 0.3, width: innerWidth * 0.4, height: innerHeight * 0.4 }, fw = Math.min(f.width, (f.height * 9) / 16);
      film.animate([{ transform: at({ x: f.left + (f.width - fw) / 2 - left, y: f.top + (f.height - (fw * 16) / 9) / 2 - top, s: fw / bw }) }, { transform: at(place) }], { duration: 620, easing: "cubic-bezier(0.2, 0.85, 0.2, 1)" });
    };

    // --- the timeline under a finger or a mouse
    const frameAt = (x: number) => { const b = strip.getBoundingClientRect(); return hand ? T + (x - b.left - W / 2) / px : (x - b.left - 1) / px; };
    const down = (e: PointerEvent) => {
      if (e.button || !isFile) return;
      strip.setPointerCapture(e.pointerId);
      if (!lead) { resume = !v.paused; lead = true; v.pause(); }
      [speed, to] = [0, null];
      grab = { x: e.clientX, t: T, far: 0, at: e.timeStamp };
      if (!hand) T = clamp(frameAt(e.clientX), 0, frames - 1);
    };
    const move = (e: PointerEvent) => {
      if (!grab) return;
      const before = T, s = Math.max(0.004, (e.timeStamp - grab.at) / 1000);
      grab.far = Math.max(grab.far, Math.abs(e.clientX - grab.x));
      grab.at = e.timeStamp;
      T = clamp(hand ? grab.t - (e.clientX - grab.x) / px : frameAt(e.clientX), 0, frames - 1);
      speed += ((T - before) / s - speed) * 0.5;
    };
    const up = (e: PointerEvent) => {
      if (!grab) return;
      const tapped = grab.far < 6, stale = e.timeStamp - grab.at > 90;
      grab = null;
      if (!hand || stale || tapped) speed = 0;
      // A tap goes to the start of the shot under the finger.
      if (hand && tapped) { const f = frameAt(e.clientX), s = shots(); to = Math.max(...s.filter((q) => q <= Math.max(0, f) && q < frames)); }
    };
    // --- the picture: a tap, the line between raw and finished, or the next film
    let touch: { x: number; y: number; way: "" | "x" | "y" | "-"; at: number } | null = null;
    const press = (e: PointerEvent) => { moved = false; if (isFile && !e.button && !(e.target as Element).closest("input, .sc-hush")) touch = { x: e.clientX, y: e.clientY, way: "", at: e.timeStamp }; };
    const pull = (e: PointerEvent) => {
      if (!touch) return;
      const dx = e.clientX - touch.x, dy = e.clientY - touch.y, b = film.getBoundingClientRect();
      if (!touch.way) {
        if (Math.hypot(dx, dy) < 9) return;
        touch.way = rawOn && Math.abs(dx) > Math.abs(dy) ? "x" : hand && e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx) ? "y" : "-";
        moved = true;
        film.setPointerCapture(e.pointerId);
      }
      if (touch.way === "x") cut = hold = clamp(((e.clientX - b.left) / b.width) * 100, 3, 97);
      if (touch.way === "y" && !rolling) gsap.set(roll, { y: (dy * ((dy < 0 ? files[n + 1] : files[n - 1]) ? 1 : 0.22)) / (b.width / film.offsetWidth) });
    };
    const let_go = (e: PointerEvent) => {
      if (touch?.way === "y" && !rolling) {
        const dy = e.clientY - touch.y, d = dy < 0 ? 1 : -1, quick = Math.abs(dy) / Math.max(1, e.timeStamp - touch.at) > 0.45;
        if (e.type === "pointerup" && files[n + d] && (Math.abs(dy) > film.getBoundingClientRect().height * 0.16 || quick)) go(d);
        else gsap.to(roll, { y: 0, duration: 0.4, ease: "power3.out" });
      }
      touch = null;
    };
    const keys = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, k = e.key;
      if (e.ctrlKey || e.metaKey || e.altKey || !isFile || (t.closest("button") && /^( |Enter)$/.test(k)) || t === split) return;
      const s = shots(), here = Math.round(to ?? T);
      const did = k === " " || k === "k" ? toggle() : k === "ArrowRight" ? seek(here + (e.shiftKey ? 1 : FPS)) : k === "ArrowLeft" ? seek(here - (e.shiftKey ? 1 : FPS))
        : k === "ArrowDown" ? seek(s.find((q) => q > here) ?? frames - 1) : k === "ArrowUp" ? seek([...s].reverse().find((q) => q < here - 4) ?? 0) : k === "n" ? go(1) : k === "p" ? go(-1) : k === "r" ? raw() : k === "m" ? sound() : k === "f" ? full() : null;
      if (did !== null) e.preventDefault();
    };
    const awake = () => { idle = 0; };

    const tick = (_: number, ms: number) => {
      if (!live || !isFile) return;
      const dt = Math.min(0.05, ms / 1000), running = !v.paused && !v.ended;
      age += dt;
      if (lead) {
        if (!grab && speed) { T = clamp(T + speed * dt, 0, frames - 1); speed *= Math.exp(-dt * 3.2); if (Math.abs(speed) < 14 || T <= 0 || T >= frames - 1) speed = 0; }
        if (to !== null) { T = damp(T, to, 13, dt); if (Math.abs(T - to) < 0.5) { T = to; to = null; } }
        const s = (Math.round(T) + 0.02) / FPS;
        if (v.seeking || v.readyState < 1) { /* the last one has not landed yet */ }
        else if (Math.abs(v.currentTime - s) > 0.5 / FPS) v.currentTime = s;
        else if (!grab && !speed && to === null) { lead = false; if (resume) play(); }
      } else {
        // The clock of the film comes in steps; the timeline runs evenly and is drawn towards it.
        const real = v.currentTime * FPS;
        if (running && v.readyState > 2) T += dt * FPS * v.playbackRate;
        T = Math.abs(real - T) > 8 ? real : T + (real - T) * (running ? 0.12 : 0.3);
      }
      T = clamp(T, 0, frames - 1);
      reels.played = T / frames;
      reels.pace = running || lead ? px * FPS : 0;
      if (hand && !near && running && !lead && !rawOn && !reducedMotion()) { idle += dt; if (idle > 4.2) { near = true; put(); if (!told && files.length > 1) { told = true; el.dataset.hint = ""; setTimeout(() => { delete el.dataset.hint; }, 3600); } } }
      // The raw take keeps in step
      if (rawOn || cut > 0) {
        const ready = r.readyState > 1 && !r.seeking;
        if (rawOn && ready) cut = Math.abs(hold - cut) < 0.2 ? hold : damp(cut, hold, 7, dt);
        if (!rawOn) { cut = cut < 0.4 ? 0 : damp(cut, 0, 9, dt); if (!cut) drop(r); }
        if (r.src) {
          const off = r.currentTime - v.currentTime;
          if (r.readyState > 0 && !r.seeking && Math.abs(off) > (running ? 0.22 : 0.02)) r.currentTime = v.currentTime;
          else r.playbackRate = running ? clamp(1 - off * 1.6, 0.75, 1.25) : 1;
          if (running && r.paused) r.play().catch(() => {});
          else if (!running && !r.paused) r.pause();
        }
        r.style.clipPath = `inset(0 ${(100 - cut).toFixed(2)}% 0 0)`;
        line.style.left = `${cut.toFixed(2)}%`;
        split.value = cut.toFixed(0);
        el.dataset.raw = String(cut > 1);
      } else if (el.dataset.raw !== "false") { r.style.clipPath = "inset(0 100% 0 0)"; el.dataset.raw = "false"; }
      // Its light on the room
      if (running && ++beat % 3 === 0 && v.readyState > 1) { glow.globalAlpha = 0.16; glow.drawImage(v, 0, 0, 12, 20); }
      if (near) { thin.style.transform = `scaleX(${(T / frames).toFixed(4)})`; return; }
      const id = `${T.toFixed(2)}${age < 2 ? age : ""}`;
      if (id === was) return;
      was = id;
      const text = code(Math.round(T));
      if (codes[0].textContent !== text) { codes.forEach((c) => { c.textContent = text; }); pos.value = String(Math.round(T)); pos.max = String(frames - 1); }
      if (!hand) {
        // In words, what the playhead is standing on
        const e = reel?.edit, on = (m?: [number, number, string][]) => m?.filter(([a, b]) => T >= a && T < b).map((q) => q[2]) ?? [];
        [on(e?.titles)[0] ?? "", [...on(e?.graphics), ...on(e?.motion)].join(", ")].forEach((t, q) => { if (names[q].textContent !== t) names[q].textContent = t; });
      }
      drawEdit(pen, reel, { w: W, d: sharp, look: look(), at: T, frames, px, x0: hand ? W / 2 - T * px : 1, age: reducedMotion() ? 9 : age, face, name: cur?.title ?? "" });
      head.style.transform = hand ? "" : `translate3d(${(1 + T * px).toFixed(2)}px,0,0)`;
    };

    const on: [EventTarget, string, (e: never) => void][] = [
      [v, "play", () => tell({ play: true })], [v, "pause", () => tell({ play: lead ? resume : false })], [v, "volumechange", () => tell({ mute: v.muted })], [v, "loadeddata", shown],
      [v, "loadedmetadata", () => { if (!reel && isFile) { frames = Math.max(1, Math.round(v.duration * FPS)); measure(); } }],
      [v, "ended", () => { if (!lead && !rawOn && files[n + 1]) go(1); }],
      [strip, "pointerdown", down], [strip, "pointermove", move], [strip, "pointerup", up], [strip, "pointercancel", up],
      [film, "pointerdown", press], [film, "pointermove", pull], [film, "pointerup", let_go], [film, "pointercancel", let_go],
      [split, "input", () => { cut = hold = clamp(+split.value, 3, 97); }], [pos, "input", () => seek(+pos.value)],
      [el, "keydown", keys], [el, "pointerdown", awake], [el, "close", closed], [el, "cancel", (e: Event) => { e.preventDefault(); close(); }],
      [window, "resize", measure],
    ] as [EventTarget, string, (e: never) => void][];
    on.forEach(([t, k, f]) => t.addEventListener(k, f as EventListener));
    gsap.ticker.add(tick);
    if (start !== undefined) reels.show(start);
    return () => {
      on.forEach(([t, k, f]) => t.removeEventListener(k, f as EventListener));
      gsap.ticker.remove(tick);
      reels.show = () => {};
      reels.ready = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const i = now ? list.indexOf(now) : -1, file = !!now && parseVideo(now.videoUrl)?.kind === "file", go = act;
  return (
    <dialog ref={root} className="screening" tabIndex={-1} data-hand="true" data-near="false" aria-label={now?.title ?? "Player"}>
      <canvas className="sc-air" width={12} height={20} aria-hidden="true" />
      <div className="sc">
        <div className="sc-film">
          <div className="sc-roll">
            <video className="sc-fin" playsInline preload="auto" />
            <video className="sc-rawtake" muted playsInline preload="auto" tabIndex={-1} aria-hidden="true" />
            {/* eslint-disable @next/next/no-img-element */}
            <img className="sc-cover" alt="" />
            <canvas className="sc-ghost" aria-hidden="true" />
            <img className="sc-above" alt="" />
            <img className="sc-below" alt="" />
            {/* eslint-enable @next/next/no-img-element */}
            <i className="sc-line" aria-hidden="true" />
          </div>
          {now && !file && <Player key={now.id} item={now} />}
          <button type="button" className="sc-tap" aria-label={is.play ? "Pause" : "Play"} data-play={is.play} onClick={() => go.current?.tap()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg></button>
          <span className="sc-tag" data-side="raw">Raw</span>
          <span className="sc-tag" data-side="finished">Finished</span>
          <input className="sc-split" type="range" min={3} max={97} defaultValue={50} aria-label="Raw take on the left, finished edit on the right" disabled={!is.raw} />
          {is.hushed && <button type="button" className="btn btn-lit sc-hush" onClick={() => go.current?.sound()}>Turn the sound on</button>}
          <i className="sc-thin" aria-hidden="true" />
          <span className="sc-hint" aria-hidden="true">Swipe up for the next video</span>
        </div>
        <div className="sc-side">
          <div className="sc-words" aria-live="polite">
            <p className="sc-count">{now && `${i + 1} of ${list.length}`}<span>{now && [now.category, now.year].filter(Boolean).join(", ")}</span></p>
            <h2>{now?.title}</h2>
            <p className="sc-about">{now?.description}</p>
            <p className="sc-tc" aria-hidden="true">00:00:00:00</p>
          </div>
          <p className="sc-live" aria-hidden="true"><b /><span /></p>
          <div className="sc-strip">
            <ul className="sc-lanes" aria-hidden="true">{LANES.map((l) => <li key={l} style={{ top: LOOK.desk[l][0], height: LOOK.desk[l][1] }}>{l}</li>)}</ul>
            <canvas aria-hidden="true" />
            <span className="sc-head" aria-hidden="true"><svg viewBox="0 0 24 30"><path d="M2 0h20a2 2 0 0 1 2 2v15L12 30 0 17V2a2 2 0 0 1 2-2z" /></svg></span>
            <input className="sc-pos" type="range" min={0} max={1} defaultValue={0} aria-label="Position in the film" />
          </div>
          <div className="sc-bar">
            <button type="button" className="sc-tool sc-play" aria-label={is.play ? "Pause" : "Play"} onClick={() => go.current?.toggle()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={is.play ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z"} /></svg></button>
            <span className="sc-tc sc-clock" aria-hidden="true">00:00:00:00</span>
            {now && raws[now.videoUrl] && <button type="button" className="sc-tool sc-raw" aria-pressed={is.raw} onClick={() => go.current?.raw()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v16H4zM13 4h1.6v16H13zM17 4h3v2.4h-3zM17 8.5h3v2.4h-3zM17 13h3v2.4h-3zM17 17.6h3V20h-3z" /></svg>Raw take</button>}
            <button type="button" className="sc-tool" aria-pressed={!is.mute} onClick={() => go.current?.sound()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={is.mute ? "M4 9v6h4l5 4.5v-15L8 9zM16 9.2l5 5.6M21 9.2l-5 5.6" : "M4 9v6h4l5 4.5v-15L8 9zM16 9c1.6 1.6 1.6 4.4 0 6M18.6 6.4c3.2 3.2 3.2 8 0 11.2"} /></svg><span>Sound</span></button>
            <button type="button" className="sc-tool sc-full" aria-label="Full screen" onClick={() => go.current?.full()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg><span>Full screen</span></button>
            <button type="button" className="sc-tool sc-share" aria-label="Share this video" onClick={() => go.current?.share()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.5L12 3.5l4 4M7 11H5v9h14v-9h-2" /></svg><span>Share</span>{is.copied && <b role="status">Link copied</b>}</button>
            {i > 0 && <button type="button" className="sc-tool sc-back" aria-label="Previous video" onClick={() => go.current?.back()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>}
            {i >= 0 && i < list.length - 1 && <button type="button" className="sc-tool sc-next" onClick={() => go.current?.next()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>Next video</button>}
          </div>
        </div>
        <button type="button" className="sc-close" aria-label="Close" onClick={() => go.current?.close()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>
    </dialog>
  );
}
