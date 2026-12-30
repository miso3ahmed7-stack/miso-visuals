"use client";
import { useRef, type CSSProperties } from "react";
import type { Listed } from "@/lib/types";
import Flip from "./Flip";
import Lamps from "./Lamps";
import Shot from "./Shot";
import { clamp, glide, gsap, MOTION_OK, ScrollTrigger, useGSAP } from "./motion";

// Deterministic, so server and client render the same waveform.
const wave = (clip: number) => Array.from({ length: 56 }, (_, i) => Math.round(18 + 78 * Math.abs(Math.sin(i * 0.37 + clip * 2.1) * Math.cos(i * 0.11 + clip))));

/** Scroll drags the timeline under a fixed playhead; a clip lights up while it is being played. */
export default function Process({ steps }: { steps: Listed[] }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!;
        const track = el.querySelector<HTMLElement>(".track")!;
        const clips = [...el.querySelectorAll<HTMLElement>(".clip")];
        let w = 1, spots: [number, number][] = [];
        const measure = () => { w = track.scrollWidth; spots = clips.map((c) => [c.offsetLeft, c.offsetWidth]); };
        measure();
        const place = (p: number) => {
          const x = p * w;
          track.style.transform = `translate3d(${-x}px,0,0)`;
          clips.forEach((c, i) => {
            const [left, wide] = spots[i], k = clamp((x - left) / wide), d = clamp((left + wide / 2 - x) / wide, -1.4, 1.4), far = Math.max(0, Math.abs(d) - 0.35);
            // The clip under the playhead faces the viewer; the others lean away along the curve.
            c.style.transform = `perspective(1100px) translate3d(0,0,${(-far * 190).toFixed(1)}px) rotateY(${(-Math.sign(d) * far * 44).toFixed(2)}deg)`;
            c.style.setProperty("--k", String(k));
            c.dataset.on = String(k > 0 && k < 1);
          });
        };
        const again = ScrollTrigger.create({ trigger: el, onRefresh: measure });
        const stop = glide(el, "top top", "bottom bottom", place);
        return () => {
          again.kill();
          stop();
          track.removeAttribute("style");
          clips.forEach((c) => { c.removeAttribute("style"); delete c.dataset.on; });
        };
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} id="process" data-scene="timeline" className="process" style={{ "--steps": steps.length } as CSSProperties} aria-labelledby="process-title">
      <div className="pin">
        <Lamps set="shot" at=".process" />
        <h2 id="process-title"><Flip text="From idea to final cut" /></h2>
        <Shot steps={steps.length} />
        <div className="reel">
          <ol className="track">
            {steps.map((s, i) => (
              <li key={s.id} className="clip">
                <h3>{s.title}</h3>
                <p>{s.description}</p>
                <span className="wave" aria-hidden="true">{wave(i).map((h, j) => <i key={j} style={{ height: `${h}%` }} />)}</span>
              </li>
            ))}
          </ol>
          <span className="playhead" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
