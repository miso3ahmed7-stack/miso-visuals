"use client";
import { useEffect, useRef } from "react";
import { clamp, glide, reducedMotion } from "./motion";

const ss = (k: number, a: number, b: number) => { const x = clamp((k - a) / (b - a)); return x * x * (3 - 2 * x); };

/**
 * The desk of the opening, close (blender/macro.py), behind the words about the studio. It was photographed with the lens
 * focused on the films at the back, on the timeline and on the controls. It fills the view and stays there while scrolling
 * pulls the focus from one to the next, and dims as the words come up over it.
 */
export default function Pull() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const el = root.current!, [, mid, near] = [...el.querySelectorAll<HTMLElement>("picture")], set = el.firstElementChild as HTMLElement;
    const all = el.querySelector<HTMLElement>("span")!;
    return glide(el.parentElement!, "top 80%", "top -100%", (k) => {
      mid.style.opacity = ss(k, 0.45, 0.6).toFixed(3);
      near.style.opacity = ss(k, 0.66, 0.81).toFixed(3);
      all.style.transform = k > 0 ? `scale(${(1.1 - k * 0.08).toFixed(4)})` : "none";
      set.style.setProperty("--d", ss(k, 0.58, 0.88).toFixed(3));
    });
  }, []);
  return (
    <div ref={root} className="pull" aria-hidden="true">
      <div>
        <span>
        {["far", "mid", "near"].map((f) => (
          <picture key={f}>
            <source media="(max-width: 860px)" srcSet={`/set/pull-tall-${f}.webp`} />
            <img src={`/set/pull-wide-${f}.webp`} alt="" loading="lazy" decoding="async" />
          </picture>
        ))}
        </span>
      </div>
    </div>
  );
}
