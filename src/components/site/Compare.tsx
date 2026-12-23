"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { parseInstagram, parseVideo } from "@/lib/media";
import type { Comparison } from "@/lib/types";
import Corridor from "./Corridor";
import { gsap, MOTION_OK, reducedMotion, ScrollTrigger, stage, useGSAP } from "./motion";
import Player, { playable } from "./Player";

/** Part one: the grade sweeps across the whole screen as you scroll. */
export function TheCut() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!;
        gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: true } })
          .fromTo(el, { "--x": 100 }, { "--x": 0, duration: 0.72, ease: "sine.inOut" }, 0.12)
          .fromTo(".cut-cam", { scale: 1 }, { scale: 1.55, duration: 1, ease: "power1.in" }, 0)
          .fromTo(".word-a", { xPercent: 4 }, { xPercent: -10, duration: 1 }, 0)
          .fromTo(".word-b", { xPercent: 10 }, { xPercent: -4, duration: 1 }, 0);
        ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onToggle: (s) => void (stage.covered = s.isActive) });
        return () => void (stage.covered = false);
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} id="before-after" data-scene="cut" className="thecut" aria-labelledby="ba-title" style={{ "--x": 50 } as CSSProperties}>
      <div className="pin">
        <h2 id="ba-title" className="sr">Before and after</h2>
        <div className="side side-a" aria-hidden="true">
          <div className="cut-cam"><Corridor /></div>
          <p className="word word-a">Before</p>
          <p className="log">Flat log footage</p>
        </div>
        <div className="side side-b" aria-hidden="true">
          <div className="cut-cam"><Corridor graded /></div>
          <p className="word word-b">After</p>
          <p className="log">Cut, graded, lit</p>
        </div>
        <span className="blade" aria-hidden="true" />
        <p className="note">Illustrated frame. The real reels are next.</p>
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
        <h3 aria-live="polite">{item.title}</h3>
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
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);
  const [x, setX] = useState(50);
  const [playing, setPlaying] = useState(false);
  const va = parseVideo(item.beforeVideoUrl), vb = parseVideo(item.afterVideoUrl);
  const dual = va?.kind === "file" && vb?.kind === "file";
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

  const toggle = async () => {
    if (!dual) return setPlaying(true);
    if (playing) {
      a.current?.pause();
      b.current?.pause();
      return setPlaying(false);
    }
    try {
      await Promise.all([a.current?.play(), b.current?.play()]);
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };
  const sync = () => {
    if (a.current && b.current && Math.abs(a.current.currentTime - b.current.currentTime) > 0.12) a.current.currentTime = b.current.currentTime;
  };
  const embed = playing && !dual;
  const layer = (graded: boolean) => {
    const v = graded ? vb : va, poster = graded ? item.afterPosterUrl : item.beforePosterUrl;
    if (dual) return <video ref={graded ? b : a} src={v!.src} poster={poster || undefined} loop playsInline muted={!graded} preload="metadata" onTimeUpdate={graded ? sync : undefined} />;
    // eslint-disable-next-line @next/next/no-img-element
    if (stills) return <img src={poster} alt="" loading="lazy" />;
    return <Corridor graded={graded} />;
  };

  return (
    <div ref={root} className="monitor-wrap">
      <div className="monitor" style={{ "--x": x } as CSSProperties}>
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
          <button type="button" className="btn btn-lit" onClick={() => (embed ? setPlaying(false) : void toggle())}>
            {embed ? "Back to the split" : dual && playing ? "Pause" : dual ? "Play both" : "Play the reel"}
          </button>
        )}
        {illustrated && !embed && <p>Drag the line. This frame is an illustration; play the reel for the real cut.</p>}
      </div>
    </div>
  );
}
