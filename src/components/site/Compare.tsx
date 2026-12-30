"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { hasSplit, pairOf, parseInstagram } from "@/lib/media";
import type { Comparison } from "@/lib/types";
import Corridor from "./Corridor";
import Flip from "./Flip";
import { spare } from "./clip";
import { damp, glide, gsap, reducedMotion, reels, ScrollTrigger } from "./motion";
import { usePair } from "./pair";
import Player, { playable } from "./Player";
import Takes from "./Takes";

type Props = { items: Comparison[]; /** Every project's video, in order: the full version opens in the player. */ videos: string[] };

/** The raw takes in space, one stop each. Without motion or a canvas, or with takes it cannot show, the same ones are a list. */
export function Viewer({ items, videos }: Props) {
  const [flat, setFlat] = useState(false);
  useEffect(() => { if (reducedMotion()) setFlat(true); }, []);
  useEffect(() => { if (flat) ScrollTrigger.refresh(); }, [flat]);
  const fits = items.length > 1 && items.every((c) => pairOf(c.afterVideoUrl) || (!hasSplit(c) && c.beforePosterUrl && c.afterPosterUrl));
  return flat || !fits ? <Listed items={items} videos={videos} /> : <Takes items={items} videos={videos} flat={() => setFlat(true)} />;
}

/** Every edit next to its raw take, with a divider you drag yourself. */
function Listed({ items, videos }: Props) {
  const [i, setI] = useState(0);
  const item = items[i] ?? items[0];
  if (!item) return null;
  const ig = parseInstagram(item.instagramUrl);
  return (
    <section id="before-after" data-scene="viewer" className="viewer viewer-flat" aria-labelledby="ba-title">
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
      <Monitor key={item.id} item={item} full={item.afterVideoUrl ? videos.indexOf(item.afterVideoUrl) : -1} />
    </section>
  );
}

/**
 * One reel behind a divider you drag. The built-in edits play both sides from a single light file on one canvas; uploads
 * play their own two files, or stand still. Sound belongs to the full video, which opens in the player.
 */
function Monitor({ item, full }: { item: Comparison; full: number }) {
  const root = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLCanvasElement>(null);
  const [x, setX] = useState(50);
  const [playing, setPlaying] = useState(false);
  const pair = pairOf(item.afterVideoUrl);
  const dual = !pair && hasSplit(item);
  const { a, b } = usePair(root, dual);
  const stills = !!(item.beforePosterUrl && item.afterPosterUrl);
  const cut = useRef(50);
  useEffect(() => { cut.current = x; }, [x]);

  useEffect(() => {
    if (!pair) return;
    const box = root.current!, canvas = plate.current!, c = canvas.getContext("2d", { alpha: false })!;
    canvas.width = 720;
    canvas.height = 1280;
    const still = new Image(), move = !reducedMotion() && !spare();
    let v: HTMLVideoElement | null = null, near = false, was = -1, raf = 0, frame = -1;
    still.src = `${pair}.webp`;
    still.onload = () => { was = -1; if (!near) draw(); };
    const draw = () => {
      const src = v && v.readyState >= 2 && v.currentTime > 0 ? v : still.complete && still.naturalWidth ? still : null;
      if (!src) return;
      const w = src === v ? v!.videoWidth : still.naturalWidth, h = src === v ? v!.videoHeight : still.naturalHeight, k = Math.round((cut.current / 100) * 720), half = w / 2;
      if (k > 0) c.drawImage(src, 0, 0, (half * k) / 720, h, 0, 0, k, 1280);
      if (k < 720) c.drawImage(src, half + (half * k) / 720, 0, half - (half * k) / 720, h, k, 0, 720 - k, 1280);
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = v ? Math.round(v.currentTime * 30) : 0;
      if (t === frame && cut.current === was) return;
      frame = t;
      was = cut.current;
      draw();
    };
    const io = new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (near) {
        if (!v && move) {
          v = document.createElement("video");
          Object.assign(v, { muted: true, defaultMuted: true, loop: true, playsInline: true, preload: "auto", tabIndex: -1, className: "feed", src: `${pair}.mp4` });
          v.setAttribute("muted", "");
          v.setAttribute("playsinline", "");
          v.setAttribute("aria-hidden", "true");
          box.append(v);
        }
        v?.play().catch(() => {});
        tick();
      } else if (v) { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); v = null; }
    }, { threshold: 0.1 });
    io.observe(box);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      if (v) { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); }
    };
  }, [pair]);

  // It swings round to face the viewer as it arrives, and leans with the divider afterwards.
  useEffect(() => {
    if (reducedMotion()) return;
    const box = root.current!, set = box.querySelector<HTMLElement>(".monitor")!;
    let come = 0, lean = 0, was = "";
    const stop = glide(box, "top 100%", "top 30%", (k) => { come = 1 - k; });
    const tick = (_: number, ms: number) => {
      lean = damp(lean, (cut.current - 50) * 0.16, 7, Math.min(0.05, ms / 1000));
      const next = (come < 0.002 || come > 0.998) && Math.abs(lean) < 0.01 ? "none" : `perspective(1200px) translate3d(0,0,${(-come * 220).toFixed(1)}px) rotateX(${(come * 14).toFixed(2)}deg) rotateY(${(come * -48 + lean).toFixed(2)}deg)`;
      if (next !== was) set.style.transform = was = next;
    };
    gsap.ticker.add(tick);
    return () => { stop(); gsap.ticker.remove(tick); set.style.transform = ""; };
  }, []);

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

  const layer = (graded: boolean) => {
    const poster = graded ? item.afterPosterUrl : item.beforePosterUrl;
    if (dual) return <video ref={graded ? b : a} src={graded ? item.afterVideoUrl : item.beforeVideoUrl} poster={poster || undefined} loop playsInline muted preload="none" />;
    // eslint-disable-next-line @next/next/no-img-element
    if (stills) return <img src={poster} alt="" loading="lazy" />;
    return <Corridor graded={graded} />;
  };
  return (
    <div ref={root} className="monitor-wrap">
      {/* Above the picture, so they never cover the edit's own graphics. */}
      <p className="tags" data-off={playing} aria-hidden="true"><span>{item.beforeLabel}</span><span>{item.afterLabel}</span></p>
      <div className="monitor" style={{ "--x": x } as CSSProperties}>
        {playing ? (
          <Player item={item} />
        ) : (
          <>
            {pair ? <canvas ref={plate} className="monitor-film" aria-hidden="true" /> : <><div className="side side-a">{layer(false)}</div><div className="side side-b">{layer(true)}</div></>}
            <span className="blade" aria-hidden="true"><i /></span>
            <input type="range" min="0" max="100" step="0.5" value={x} onChange={(e) => setX(+e.target.value)} aria-label={`Reveal ${item.beforeLabel} or ${item.afterLabel}`} aria-valuetext={`${Math.round(100 - x)}% ${item.afterLabel}`} />
          </>
        )}
      </div>
      <div className="monitor-foot">
        {(full >= 0 || playable(item)) && <button type="button" className="btn btn-lit" onClick={() => (full >= 0 ? reels.show(full) : setPlaying(!playing))}>{playing ? "Back to the split" : "Play with sound"}</button>}
        <p>{pair || dual || stills ? "Drag the line across the video." : "Drag the line. This frame is an illustration; play the reel for the real cut."}</p>
      </div>
    </div>
  );
}
