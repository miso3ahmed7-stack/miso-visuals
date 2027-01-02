"use client";
import { useEffect } from "react";
import { reducedMotion, ScrollTrigger } from "./motion";

/** Housekeeping: measures the page again once the typefaces are in, and keeps scenes that are far away from being drawn. */
export default function Remeasure() {
  useEffect(() => {
    void document.fonts.ready.then(() => ScrollTrigger.refresh());
    if (reducedMotion()) return;
    // Watched through the section around it: a scene is near while any part of its run is.
    const scenes = new Map([...document.querySelectorAll<HTMLElement>(".pin, .pull > div, .cans canvas")].map((x) => [x.parentElement!, x]));
    const io = new IntersectionObserver((all) => all.forEach((e) => scenes.get(e.target as HTMLElement)?.toggleAttribute("data-far", !e.isIntersecting)), { rootMargin: "100% 0px" });
    scenes.forEach((_, around) => io.observe(around));
    return () => { io.disconnect(); scenes.forEach((x) => x.removeAttribute("data-far")); };
  }, []);
  return null;
}
