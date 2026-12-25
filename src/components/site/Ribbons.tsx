"use client";
import { useEffect, useRef } from "react";
import { gsap, reducedMotion, stage } from "./motion";

const WORDS = ["Edit", "Motion", "Colour", "Sound", "Story"];

/** Two strips of film leader crossing the screen. Scrolling pulls them faster. */
export default function Ribbons() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const rows = [...root.current!.querySelectorAll<HTMLElement>(".ribbon-in")];
    const x = [0, 0];
    let seen = false, pull = 0;
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    io.observe(root.current!);
    const tick = (_: number, dt: number) => {
      if (!seen) return;
      pull += (Math.min(60, Math.abs(stage.velocity)) - pull) * 0.12;
      rows.forEach((r, i) => {
        const half = r.scrollWidth / 2;
        x[i] = (x[i] + (Math.min(dt, 60) / 1000) * (110 + pull * 55)) % half;
        r.style.transform = `translate3d(${i ? x[i] - half : -x[i]}px,0,0) skewX(${(i ? 1 : -1) * pull * 0.4}deg)`;
      });
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); io.disconnect(); };
  }, []);
  const strip = Array.from({ length: 6 }, () => WORDS).flat();
  return (
    <div ref={root} className="ribbons" aria-hidden="true">
      {["a", "b"].map((k) => (
        <div key={k} className={`ribbon ribbon-${k}`}>
          <div className="ribbon-in">
            {strip.map((w, i) => <span key={i}>{w}<svg viewBox="0 0 18 22"><path d="M0 0h18v13l-9 9-9-9z" /></svg></span>)}
          </div>
        </div>
      ))}
    </div>
  );
}
