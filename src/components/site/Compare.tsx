"use client";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { hasSplit, parseInstagram } from "@/lib/media";
import type { Comparison } from "@/lib/types";
import Corridor from "./Corridor";
import Flip from "./Flip";
import { gsap, MOTION_OK, reducedMotion, ScrollTrigger, stage, useGSAP } from "./motion";
import Player, { playable } from "./Player";

/** Plays the raw and the finished video as one: only while on screen, and locked to the same frame. */
function usePair(box: RefObject<HTMLElement | null>, on: boolean, from = 0) {
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!on || !box.current) return;
    const still = reducedMotion();
    if (from) for (const v of [a.current, b.current]) if (v && !v.currentTime) v.currentTime = from;
    let raf = 0;
    const lock = () => {
      raf = requestAnimationFrame(lock);
      const x = a.current, y = b.current;
      if (!x || !y || y.paused) return;
      const d = y.currentTime - x.currentTime;
      if (Math.abs(d) > 0.4) {
        if (!x.seeking) x.currentTime = y.currentTime;
      } else x.playbackRate = Math.abs(d) < 0.015 ? 1 : 1 + Math.max(-0.3, Math.min(0.3, d * 2));
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      for (const v of [a.current, b.current]) {
        if (!v) continue;
        if (!e.isIntersecting) v.pause();
        else if (!still) v.play().catch(() => {});
      }
      if (e.isIntersecting) lock();
    }, { threshold: 0.15 });
    io.observe(box.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [box, on, from]);
  return { a, b };
}

/** Part one: the edit sweeps across the whole screen as you scroll. */
export function TheCut({ item }: { item?: Comparison }) {
  const root = useRef<HTMLElement>(null);
  // Start where the graphics are, so the difference reads at first sight.
  const { a, b } = usePair(root, !!item, 16);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!;
        // The blade crosses the footage slowly and the empty margins quickly.
        const edge = (side: "left" | "right") => () => {
          const f = el.querySelector(".cut-film")?.getBoundingClientRect();
          return f ? Math.min(100, Math.max(0, (f[side] / innerWidth) * 100)) : side === "left" ? 25 : 75;
        };
        gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true } })
          .fromTo(el, { "--x": 100 }, { "--x": edge("right"), duration: 0.12 }, 0.12)
          .to(el, { "--x": edge("left"), duration: 0.5 })
          .to(el, { "--x": 0, duration: 0.12 })
          .fromTo(".cut-cam", { scale: 1.02 }, { scale: 1.3, duration: 1 }, 0)
          .fromTo(".word-a", { y: "6vh" }, { y: 0, duration: 0.3 }, 0)
          .fromTo(".word-b", { y: "6vh" }, { y: 0, duration: 0.4 }, 0.25);
        ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onToggle: (s) => void (stage.covered = s.isActive) });
        return () => void (stage.covered = false);
      });
    },
    { scope: root },
  );
  const side = (graded: boolean) => {
    const poster = item && (graded ? item.afterPosterUrl : item.beforePosterUrl);
    return (
      <div className={`side ${graded ? "side-b" : "side-a"}`} aria-hidden="true">
        {item ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {poster && <div className="cut-cam"><img src={poster} alt="" loading="lazy" /></div>}
            <video ref={graded ? b : a} className="cut-film" src={graded ? item.afterVideoUrl : item.beforeVideoUrl} poster={poster || undefined} muted loop playsInline preload="none" />
          </>
        ) : <div className="cut-cam"><Corridor graded={graded} /></div>}
        <p className={`word ${graded ? "word-b" : "word-a"}`}>{graded ? "After" : "Before"}</p>
      </div>
    );
  };
  return (
    <section ref={root} id="before-after" data-scene="cut" className={item ? "thecut real" : "thecut"} aria-labelledby="ba-title" style={{ "--x": 50 } as CSSProperties}>
      <div className="pin">
        <h2 id="ba-title" className="sr">Before and after{item && `: ${item.title}`}</h2>
        {side(false)}
        {side(true)}
        <span className="blade" aria-hidden="true" />
        {!item && <p className="note">Illustrated frame. The real reels are next.</p>}
      </div>
    </section>
  );
}

/** Part two: the real entries, with a divider you drag yourself. */
export function Viewer({ items }: { items: Comparison[] }) {
  const [i, setI] = useState(0);
  const item = items[i] ?? items[0];
  if (!item) return null;
  const ig = parseInstagram(item.instagramUrl);
  return (
    <section data-scene="viewer" className="viewer" aria-label="Before and after reels">
      <div className="viewer-info">
        <h3 aria-live="polite"><Flip text={item.title} /></h3>
        <p>{item.description}</p>
        {items.length > 1 && (
          <ul className="picker">
            {items.map((c, n) => (
              <li key={c.id}><button type="button" aria-pressed={n === i} onClick={() => setI(n)}>{c.title}</button></li>
            ))}
          </ul>
        )}
        {ig && <a className="btn" href={ig.permalink} target="_blank" rel="noopener noreferrer">Watch on Instagram</a>}
      </div>
      <Monitor key={item.id} item={item} />
    </section>
  );
}

function Monitor({ item }: { item: Comparison }) {
  const root = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(50);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const dual = hasSplit(item);
  const { a, b } = usePair(root, dual);
  const stills = !!(item.beforePosterUrl && item.afterPosterUrl);
  const illustrated = !dual && !stills;

  // Sweep in once when the monitor arrives.
  useEffect(() => {
    if (reducedMotion()) return;
    const o = { v: 96 };
    const tw = gsap.fromTo(o, { v: 96 }, { v: 50, duration: 1.4, ease: "power3.out", onUpdate: () => setX(o.v), scrollTrigger: { trigger: root.current, start: "top 65%", once: true } });
    const stop = () => tw.kill();
    const el = root.current!;
    el.addEventListener("pointerdown", stop);
    el.addEventListener("keydown", stop);
    return () => {
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("keydown", stop);
      tw.scrollTrigger?.kill();
      tw.kill();
    };
  }, []);

  const toggleSound = () => {
    const y = b.current;
    if (!y) return;
    y.muted = sound;
    if (sound && reducedMotion()) [a.current, y].forEach((v) => v?.pause());
    if (!sound) [a.current, y].forEach((v) => v?.play().catch(() => {}));
    setSound(!sound);
  };
  const embed = playing && !dual;
  const layer = (graded: boolean) => {
    const poster = graded ? item.afterPosterUrl : item.beforePosterUrl;
    if (dual) return <video ref={graded ? b : a} src={graded ? item.afterVideoUrl : item.beforeVideoUrl} poster={poster || undefined} loop playsInline muted preload="none" />;
    // eslint-disable-next-line @next/next/no-img-element
    if (stills) return <img src={poster} alt="" loading="lazy" />;
    return <Corridor graded={graded} />;
  };

  return (
    <div ref={root} className="monitor-wrap">
      <div className="monitor" data-tilt="" style={{ "--x": x } as CSSProperties}>
        {embed ? (
          <Player item={item} />
        ) : (
          <>
            <div className="side side-a">{layer(false)}</div>
            <div className="side side-b">{layer(true)}</div>
            <span className="tag tag-a" aria-hidden="true">{item.beforeLabel}</span>
            <span className="tag tag-b" aria-hidden="true">{item.afterLabel}</span>
            <span className="blade" aria-hidden="true"><i /></span>
            <input type="range" min="0" max="100" step="0.5" value={x} onChange={(e) => setX(+e.target.value)} aria-label={`Reveal ${item.beforeLabel} or ${item.afterLabel}`} aria-valuetext={`${Math.round(100 - x)}% ${item.afterLabel}`} />
          </>
        )}
      </div>
      <div className="monitor-foot">
        {(dual || playable(item)) && (
          <button type="button" className="btn btn-lit" onClick={() => (dual ? toggleSound() : setPlaying(!playing))}>
            {dual ? (sound ? "Sound off" : "Play with sound") : embed ? "Back to the split" : "Play the reel"}
          </button>
        )}
        {dual && <p>Drag the line across the video.</p>}
        {illustrated && !embed && <p>Drag the line. This frame is an illustration; play the reel for the real cut.</p>}
      </div>
    </div>
  );
}
