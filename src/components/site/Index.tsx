"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { lightCopy, parseVideo } from "@/lib/media";
import type { Project } from "@/lib/types";
import type { Bend } from "./bend";
import Flip from "./Flip";
import { gsap, reducedMotion, reels } from "./motion";
import { playable } from "./Player";

/** Every project on one screen. Resting on a line plays it under the cursor; pressing it opens the full video. */
export default function Index({ projects, instagramUrl }: { projects: Project[]; instagramUrl: string }) {
  const root = useRef<HTMLElement>(null);
  const print = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (reducedMotion() || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const el = root.current!, canvas = print.current!, list = el.querySelector("ul")!;
    const rows = [...list.querySelectorAll<HTMLElement>("li")];
    const at = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0 };
    let bend: Bend | null | undefined, on = -1, live = false, dead = false, idle = 0;
    const stills: HTMLImageElement[] = [], films: HTMLVideoElement[] = [];
    const image = (i: number) => {
      const src = rows[i].dataset.still;
      if (!src) return null;
      if (!stills[i]) { stills[i] = new Image(); stills[i].crossOrigin = "anonymous"; stills[i].dataset.of = String(i); stills[i].src = src; }
      return stills[i];
    };
    const film = (i: number) => {
      const src = rows[i].dataset.film;
      if (!src) return null;
      if (!films[i]) {
        const v = (films[i] = document.createElement("video"));
        Object.assign(v, { crossOrigin: "anonymous", src, muted: true, loop: true, playsInline: true, preload: "auto" });
        v.dataset.of = String(i);
        v.addEventListener("playing", () => { if (on === i) bend?.show(v); });
      }
      return films[i];
    };
    const pick = (i: number) => {
      if (i === on) return;
      films[on]?.pause();
      on = i;
      rows.forEach((r, n) => (r.dataset.on = String(n === i)));
      canvas.dataset.on = String(i >= 0);
      if (i < 0) return;
      const start = () => {
        const s = image(i);
        if (s && on === i) bend?.show(s);
        film(i)?.play().catch(() => {});
      };
      if (bend === undefined) {
        bend = null;
        void import("./bend").then((m) => { if (!dead) { bend = m.makeBend(canvas); start(); } }).catch(() => {});
      } else start();
    };
    const over = (e: PointerEvent) => {
      at.tx = e.clientX;
      at.ty = e.clientY;
      if (!live) { at.x = at.tx; at.y = at.ty; }
      live = true;
      idle = 0;
      pick(rows.indexOf((e.target as Element).closest("li") as HTMLElement));
    };
    const out = () => { pick(-1); };
    const tick = (_: number, dt: number) => {
      if (!live) return;
      if (on < 0 && ++idle > 40) { live = false; return; }
      const f = 1 - Math.exp(-dt / 110), x = at.x, y = at.y;
      at.x += (at.tx - at.x) * f;
      at.y += (at.ty - at.y) * f;
      at.vx += ((at.x - x) / 26 - at.vx) * 0.2;
      at.vy += ((at.y - y) / 26 - at.vy) * 0.2;
      const lim = (v: number) => Math.max(-1, Math.min(1, v));
      canvas.style.transform = `translate3d(${at.x + 40}px,${Math.max(-40, Math.min(innerHeight - canvas.clientHeight + 40, at.y - canvas.clientHeight / 2))}px,0)`;
      bend?.draw(lim(at.vx), -lim(at.vy), performance.now());
    };
    list.addEventListener("pointermove", over);
    list.addEventListener("pointerleave", out);
    addEventListener("scroll", out, { passive: true });
    gsap.ticker.add(tick);
    return () => {
      dead = true;
      list.removeEventListener("pointermove", over);
      list.removeEventListener("pointerleave", out);
      removeEventListener("scroll", out);
      gsap.ticker.remove(tick);
      films.forEach((v) => { v?.pause(); v?.removeAttribute("src"); });
      bend?.dispose();
    };
  }, []);

  if (!projects.length) return null;
  return (
    <section ref={root} id="index" data-scene="index" className="index" aria-labelledby="index-title">
      <h2 id="index-title"><Flip text="All projects" /></h2>
      <ul>
        {projects.map((p, i) => {
          const v = parseVideo(p.videoUrl);
          return (
            <li key={p.id} data-rise="" style={{ "--i": i } as CSSProperties} data-still={p.coverUrl || p.posterUrl || undefined} data-film={v?.kind === "file" ? lightCopy(v.src) : undefined}>
              <button type="button" data-say={playable(p) ? "Play" : undefined} disabled={!playable(p)} onClick={() => reels.show(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {(p.coverUrl || p.posterUrl) && <img src={p.coverUrl || p.posterUrl} alt="" loading="lazy" />}
                <b>{p.title}</b>
                <span>{[p.category, p.year].filter(Boolean).join(", ")}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="index-more" data-rise=""><a className="btn" data-magnet="" href={instagramUrl} target="_blank" rel="noopener noreferrer">More on Instagram</a></p>
      <canvas ref={print} className="print" data-on="false" aria-hidden="true" />
    </section>
  );
}
