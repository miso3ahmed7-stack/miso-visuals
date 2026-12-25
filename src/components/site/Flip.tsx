"use client";
import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "./motion";

/** A line of type whose words swing up from the floor in 3D when it arrives. */
export default function Flip({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(ref.current!.querySelectorAll(".flip-w"), {
          rotateX: -100, yPercent: 70, z: -160, opacity: 0, duration: 1.1, stagger: 0.07, ease: "back.out(1.5)",
          scrollTrigger: { trigger: ref.current, start: "top 92%", toggleActions: "play none none reverse" },
        });
      });
    },
    { scope: ref, dependencies: [text], revertOnUpdate: true },
  );
  return (
    <span ref={ref} className="flip">
      {text.split(/(\s+)/).map((w, i) => (/^\s*$/.test(w) ? w : <span key={i} className="flip-w">{w}</span>))}
    </span>
  );
}
