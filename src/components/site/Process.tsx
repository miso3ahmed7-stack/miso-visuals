"use client";
import { useRef, type CSSProperties } from "react";
import type { Listed } from "@/lib/types";
import Flip from "./Flip";
import Lamps from "./Lamps";
import Shot from "./Shot";
import { clamp, glide, gsap, MOTION_OK, ScrollTrigger, useGSAP } from "./motion";

// Deterministic, so server and client render the same waveform: one path, however many bars.
const wave = (clip: number) => Array.from({ length: 72 }, (_, i) => { const h = 5 + 34 * Math.abs(Math.sin(i * 0.37 + clip * 2.1) * Math.cos(i * 0.11 + clip)); return `M${i * 5 + 2} ${(40 - h).toFixed(1)}V40`; }).join("");
/** What is on each clip: its stage of the shot above. */
const THUMBS = ["board-1", "board-4", "raw", "title", "fin"];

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
        const words = clips.map((c) => [...c.querySelectorAll<HTMLElement>("h3, p")]);
        let w = 1, edge = 0, spots: [number, number][] = [], room: number[] = [], live = false, now = 0;
        const measure = () => { w = track.scrollWidth; spots = clips.map((c) => [c.offsetLeft, c.offsetWidth]); edge = Math.min(20, innerWidth * 0.03); room = words.map((e) => Math.max(...e.map((q) => { const r = document.createRange(); r.selectNodeContents(q); return r.getBoundingClientRect().width; })) + 2 * parseFloat(getComputedStyle(e[0].parentElement!).paddingLeft) - 16); };
        measure();
        const place = (p: number) => {
          const x = p * w;
          now = p;
          track.style.transform = `translate3d(${-x}px,0,0)`;
          clips.forEach((c, i) => {
            const [left, wide] = spots[i], k = clamp((x - left) / wide), d = clamp((left + wide / 2 - x) / wide, -1.4, 1.4), far = Math.max(0, Math.abs(d) - 0.35);
            // The clip under the playhead faces the viewer; the others lean away along the curve.
            // Only what stands in the view exists for the graphics chip, and only the side that can be seen.
            const seen = Math.abs(left + wide / 2 - x) < wide / 2 + innerWidth * 0.62 && live;
            c.style.visibility = seen ? "visible" : "hidden";
            if (!seen) { c.style.transform = "none"; return; }
            c.dataset.side = d > 0 ? "l" : "r";
            const up = clamp(1 - Math.abs(d) * 1.6), lift = up * up * (3 - 2 * up);
            c.style.transform = `perspective(1100px) translate3d(0,${(-lift * 8).toFixed(1)}px,${(lift * 46 - far * 210).toFixed(1)}px) rotateX(${(-15 + lift * 5).toFixed(2)}deg) rotateY(${(-Math.sign(d) * far * 46 - d * 7).toFixed(2)}deg)`;
            c.style.setProperty("--k", String(k));
            // The words keep to the edge of the view for as long as their clip is long.
            const text = words[i], slip = Math.max(0, Math.min(x - innerWidth / 2 - left + edge, wide - room[i] - 16));
            text.forEach((e) => { e.style.transform = slip ? `translate3d(${slip.toFixed(1)}px,0,0)` : ""; });
            c.dataset.on = String(k > 0 && k < 1);
          });
        };
        const see = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; place(now); } });
        const again = ScrollTrigger.create({ trigger: el, onRefresh: measure });
        const stop = glide(el, "top top", "bottom bottom", place);
        return () => {
          again.kill();
          see.kill();
          stop();
          track.removeAttribute("style");
          clips.forEach((c) => { c.removeAttribute("style"); delete c.dataset.on; delete c.dataset.side; });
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
                {/* A block, not a card: a face, a lit top and two sides */}
                <i className="clip-top" aria-hidden="true" /><i className="clip-side" aria-hidden="true" /><i className="clip-side clip-r" aria-hidden="true" />
                <div className="clip-face">
                  <h3>{s.title}</h3>
                  <p>{s.description}</p>
                  <svg className="wave" viewBox="0 0 360 40" preserveAspectRatio="none" aria-hidden="true"><path d={wave(i)} /></svg>
                  <svg className="wave wave-on" viewBox="0 0 360 40" preserveAspectRatio="none" aria-hidden="true"><path d={wave(i)} /></svg>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <span className="clip-pic" aria-hidden="true"><img src={`/shot/${THUMBS[i % THUMBS.length]}.webp`} alt="" loading="lazy" decoding="async" /></span>
              </li>
            ))}
          </ol>
          <span className="playhead" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
