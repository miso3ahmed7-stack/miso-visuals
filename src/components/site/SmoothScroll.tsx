"use client";
import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, isPhone, reducedMotion, scroller, ScrollTrigger } from "./motion";

export default function SmoothScroll() {
  useEffect(() => {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    if (reducedMotion() || isPhone()) return; // a finger already scrolls smoothly
    const lenis = new Lenis({ lerp: 0.1, respectReducedMotion: false });
    scroller.lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      scroller.lenis = null;
    };
  }, []);
  return null;
}
