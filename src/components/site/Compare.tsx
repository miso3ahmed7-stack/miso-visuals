"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { hasSplit, parseInstagram } from "@/lib/media";
import type { Comparison } from "@/lib/types";
import Corridor from "./Corridor";
import Flip from "./Flip";
import { gsap, reducedMotion } from "./motion";
import { usePair } from "./pair";
import Player, { playable } from "./Player";

/** Every edit next to its raw take, with a divider you drag yourself. */
export function Viewer({ items }: { items: Comparison[] }) {
  const [i, setI] = useState(0);
  const item = items[i] ?? items[0];
  if (!item) return null;
  const ig = parseInstagram(item.instagramUrl);
  return (
    <section id="before-after" data-scene="viewer" className="viewer" aria-labelledby="ba-title">
      <div className="viewer-info">
        <h2 id="ba-title"><Flip text="Raw take, finished edit" /></h2>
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
