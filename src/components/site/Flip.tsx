"use client";
import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "./motion";

/** A line of type whose words rise out of a mask when it arrives. The one text reveal used across the site. */
export default function Flip({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(ref.current!.querySelectorAll(".flip-w > i"), {
          yPercent: 112, duration: 1.15, stagger: 0.055, ease: "expo.out",
          scrollTrigger: { trigger: ref.current, start: "top 90%", once: true },
        });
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
