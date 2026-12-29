"use client";
import { useEffect, useRef, type RefObject } from "react";
import { reducedMotion } from "./motion";

/** Plays the raw and the finished video as one: only while on screen, and locked to the same frame. */
export function usePair(box: RefObject<HTMLElement | null>, on: boolean) {
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!on || !box.current) return;
    const still = reducedMotion();
    let raf = 0;
    const lock = () => {
      raf = requestAnimationFrame(lock);
      const x = a.current, y = b.current;
      if (!x || !y || y.paused) return;
      const d = y.currentTime - x.currentTime;
      if (Math.abs(d) > 0.4) {
        if (!x.seeking) x.currentTime = y.currentTime;
      } else x.playbackRate = Math.abs(d) < 0.015 ? 1 : 1 + Math.max(-0.3, Math.min(0.3, d * 2));
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      for (const v of [a.current, b.current]) {
        if (!v) continue;
        if (!e.isIntersecting) v.pause();
        else if (!still) v.play().catch(() => {});
      }
      if (e.isIntersecting) lock();
    }, { threshold: 0.15 });
    io.observe(box.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [box, on]);
  return { a, b };
}
