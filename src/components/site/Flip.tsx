"use client";
import { useRef } from "react";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "./motion";

/** A line of type whose words rise out of a mask when it arrives. The one text reveal used across the site. */
export default function Flip({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const words = ref.current!.querySelectorAll(".flip-w > i");
        gsap.set(words, { yPercent: 112 });
        // The turn in space exists only while it is seen: words waiting further down cost nothing.
        ScrollTrigger.create({ trigger: ref.current, start: "top 90%", once: true, onEnter: () => {
          gsap.fromTo(words, { yPercent: 112, rotationX: -88, transformPerspective: 700, transformOrigin: "50% 100% -0.35em" }, { yPercent: 0, rotationX: 0, duration: 1.15, stagger: 0.055, ease: "expo.out", clearProps: "transform,transformOrigin" });
        } });
      });
    },
    { scope: ref, dependencies: [text], revertOnUpdate: true },
  );
  return (
    <span ref={ref} className="flip">
      {text.split(/(\s+)/).map((w, i) => (/^\s*$/.test(w) ? w : <span key={i} className="flip-w"><i>{w}</i></span>))}
    </span>
  );
}
