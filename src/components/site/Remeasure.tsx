"use client";
import { useEffect } from "react";
import { reducedMotion, ScrollTrigger } from "./motion";

/** Housekeeping: measures the page again once the typefaces are in, and keeps scenes that are far away from being drawn. */
export default function Remeasure() {
  useEffect(() => {
    void document.fonts.ready.then(() => ScrollTrigger.refresh());
    if (reducedMotion()) return;
    const pins = [...document.querySelectorAll<HTMLElement>(".pin")];
    // Watched through the section around it: a scene is near while any part of its run is.
    const io = new IntersectionObserver((all) => all.forEach((e) => { const pin = e.target.querySelector<HTMLElement>(".pin"); if (pin) pin.toggleAttribute("data-far", !e.isIntersecting); }), { rootMargin: "100% 0px" });
    pins.forEach((p) => io.observe(p.parentElement!));
    return () => { io.disconnect(); pins.forEach((p) => p.removeAttribute("data-far")); };
  }, []);
  return null;
}
