"use client";
import { useEffect } from "react";
import { reducedMotion } from "./motion";

/** Blocks marked data-rise settle into place once, in the order of their --i. CSS does the moving. */
export default function Reveals() {
  useEffect(() => {
    const all = document.querySelectorAll<HTMLElement>("[data-rise]");
    if (reducedMotion()) return;
    const io = new IntersectionObserver((list) => {
      for (const e of list) if (e.isIntersecting) { (e.target as HTMLElement).dataset.in = ""; io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -9% 0px" });
    all.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
