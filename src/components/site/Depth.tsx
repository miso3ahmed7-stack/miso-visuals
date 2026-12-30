"use client";
import { useEffect } from "react";
import { glide, reducedMotion } from "./motion";

/** A finished scene does not scroll off: it sinks back into the dark while the next one slides over it like a sheet. */
export default function Depth() {
  useEffect(() => {
    if (reducedMotion()) return;
    const stops = [...document.querySelectorAll<HTMLElement>(".work, .takes, .worlds, .services")].flatMap((s) => {
      const pin = s.querySelector<HTMLElement>(".pin");
      if (!pin || !s.nextElementSibling) return [];
      return [glide(s, "bottom bottom", "bottom top", (k) => {
        const on = k > 0 && k < 1 && !("flat" in s.dataset);
        pin.style.transform = on ? `perspective(1400px) translate3d(0,${(k * 46).toFixed(2)}%,${(-k * 420).toFixed(1)}px) rotateX(${(k * 16).toFixed(2)}deg)` : "";
        pin.style.opacity = on ? (1 - k * 0.75).toFixed(3) : "";
      }, 14)];
    });
    return () => stops.forEach((f) => f());
  }, []);
  return null;
}
