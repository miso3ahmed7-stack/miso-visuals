"use client";
import { useEffect, useRef } from "react";
import type { Project } from "@/lib/types";
import Flip from "./Flip";
import { clamp, damp, glide, gsap, reducedMotion, reels } from "./motion";
import { playable } from "./Player";

/** Every project on one screen. Resting on a line shows its still under the cursor; pressing it opens the full video. */
export default function Index({ projects, instagramUrl }: { projects: Project[]; instagramUrl: string }) {
  const root = useRef<HTMLElement>(null);
  const print = useRef<HTMLDivElement>(null);

  // The rows sit on a drum: each one rolls up into view, lies flat to be read, and rolls away over the top.
  useEffect(() => {
    if (reducedMotion()) return;
    const stops = [...root.current!.querySelectorAll<HTMLElement>("li")].map((r) => glide(r, "top bottom", "bottom top", (k) => {
      const d = (k - 0.5) * 2, away = Math.sign(d) * Math.max(0, Math.abs(d) - 0.42) / 0.58;
      const out = k <= 0 || k >= 1;
      r.style.transform = away && !out ? `perspective(900px) translate3d(0,0,${(-Math.abs(away) * 130).toFixed(1)}px) rotateX(${(away * 74).toFixed(2)}deg)` : "none";
      r.style.opacity = out ? "0" : (1 - Math.abs(away) * 0.85).toFixed(3);
    }, 12));
    return () => stops.forEach((f) => f());
  }, []);

  useEffect(() => {
    if (reducedMotion() || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const el = root.current!, card = print.current!, img = card.querySelector("img")!, list = el.querySelector("ul")!;
    const rows = [...list.querySelectorAll<HTMLElement>("li")], at = { x: 0, y: 0, tx: 0, ty: 0 };
    let on = -1, live = false, idle = 0;
    const pick = (i: number) => {
      if (i === on) return;
      on = i;
      rows.forEach((r, n) => (r.dataset.on = String(n === i)));
      const still = rows[i]?.dataset.still;
      if (still) img.src = still;
      card.dataset.on = String(!!still);
    };
    const over = (e: PointerEvent) => {
      at.tx = e.clientX;
      at.ty = e.clientY;
      if (!live) { at.x = at.tx; at.y = at.ty; }
      live = true;
      idle = 0;
      pick(rows.indexOf((e.target as Element).closest("li") as HTMLElement));
    };
    const out = () => pick(-1);
    const tick = (_: number, ms: number) => {
      if (!live) return;
      if (on < 0 && ++idle > 40) { live = false; return; }
      const dt = Math.min(0.05, ms / 1000), x = at.x;
      at.x = damp(at.x, at.tx, 9, dt);
      at.y = damp(at.y, at.ty, 9, dt);
      card.style.transform = `translate3d(${(at.x + 40).toFixed(1)}px,${Math.max(-20, Math.min(innerHeight - card.clientHeight + 20, at.y - card.clientHeight / 2)).toFixed(1)}px,0) rotate(${clamp((at.x - x) * 0.25, -5, 5).toFixed(2)}deg)`;
    };
    list.addEventListener("pointermove", over);
    list.addEventListener("pointerleave", out);
    addEventListener("scroll", out, { passive: true });
    gsap.ticker.add(tick);
    return () => {
      list.removeEventListener("pointermove", over);
      list.removeEventListener("pointerleave", out);
      removeEventListener("scroll", out);
      gsap.ticker.remove(tick);
    };
  }, []);

  if (!projects.length) return null;
  return (
    <section ref={root} id="index" data-scene="index" className="index" aria-labelledby="index-title">
      <h2 id="index-title"><Flip text="All projects" /></h2>
      <ul>
        {projects.map((p, i) => (
            <li key={p.id} data-still={p.coverUrl || p.posterUrl || undefined}>
              <button type="button" data-say={playable(p) ? "Play" : undefined} disabled={!playable(p)} onClick={() => reels.show(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {(p.coverUrl || p.posterUrl) && <img src={p.coverUrl || p.posterUrl} alt="" loading="lazy" />}
                <b>{p.title}</b>
                <span>{[p.category, p.year].filter(Boolean).join(", ")}</span>
              </button>
            </li>
        ))}
      </ul>
      <p className="index-more" data-rise=""><a className="btn" data-magnet="" href={instagramUrl} target="_blank" rel="noopener noreferrer">More on Instagram</a></p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div ref={print} className="print" data-on="false" aria-hidden="true"><img alt="" /></div>
    </section>
  );
}
