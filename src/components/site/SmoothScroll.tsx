"use client";
import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, reducedMotion, scroller, ScrollTrigger, stage } from "./motion";

export default function SmoothScroll() {
  useEffect(() => {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    if (reducedMotion()) return;
    const lenis = new Lenis({ lerp: 0.085, respectReducedMotion: false, anchors: { duration: 1.6 } });
    scroller.lenis = lenis;
    lenis.on("scroll", () => {
      stage.velocity = lenis.velocity;
      ScrollTrigger.update();
    });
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
