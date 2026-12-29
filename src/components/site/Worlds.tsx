"use client";
import { useRef, type CSSProperties } from "react";
import { FORMATS } from "@/lib/defaults";
import { spare } from "./clip";
import { clamp, damp, gsap, MOTION_OK, scrollTo, ScrollTrigger, useGSAP } from "./motion";

/** Phones held upright get films composed for them instead of a crop of the wide ones. */
const UPRIGHT = "(max-width: 860px) and (orientation: portrait)";

/** How each film opens over the last one: through an iris, a wide screen, a phone screen, a keyframe. k is 0–1. */
const DOORS: Record<string, (k: number, w: number, h: number) => string> = {
  iris: (k, w, h) => `circle(${k * Math.hypot(w, h) * 0.52}px at 50% 50%)`,
  wide: (k, w, h) => { const b = Math.max(w, (h * 16) / 9) * k, x = Math.max(0, (w - b) / 2), y = Math.max(0, (h - (b * 9) / 16) / 2); return `inset(${y}px ${x}px round ${(1 - k) * 26}px)`; },
  tall: (k, w, h) => { const t = Math.max(h, (w * 16) / 9) * k, y = Math.max(0, (h - t) / 2), x = Math.max(0, (w - (t * 9) / 16) / 2); return `inset(${y}px ${x}px round ${(1 - k) * 44}px)`; },
  key: (k, w, h) => { const r = ((w + h) / 2) * k; return `polygon(${w / 2}px ${h / 2 - r}px, ${w / 2 + r}px ${h / 2}px, ${w / 2}px ${h / 2 + r}px, ${w / 2 - r}px ${h / 2}px)`; },
};

/** The four kinds of film we make. The camera moves into one picture and comes out in the next. */
export default function Worlds() {
  const root = useRef<HTMLElement>(null);
  const n = FORMATS.length;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!;
        const films = [...el.querySelectorAll<HTMLElement>(".world")], copies = [...el.querySelectorAll<HTMLElement>(".world-copy")], tabs = [...el.querySelectorAll<HTMLButtonElement>(".world-tabs button")];
        const clips = films.map((f) => f.querySelector("video")!);
        let on = -1, W = innerWidth, H = innerHeight, at = 0, live = false;
        const size = () => { W = el.clientWidth; H = films[0].clientHeight; };
        size();
        const run = (i: number, play: boolean) => {
          const v = clips[i];
          if (!v || play === !v.paused) return;
          if (play && spare()) return;
          if (play && !v.src) v.src = `/films/${v.dataset.film}${matchMedia(UPRIGHT).matches ? "-tall" : ""}.mp4`;
          if (play) { v.muted = true; v.play().catch(() => {}); } else v.pause();
        };
        /** Give the decoders back once the section is out of sight. */
        const free = () => clips.forEach((v) => { if (!v.src) return; v.pause(); delete v.dataset.on; v.removeAttribute("src"); v.load(); });
        const place = (p: number) => {
          const c = p * n; // each film holds the screen for one unit; the next opens in its last third
          films.forEach((f, i) => {
            const k = i ? clamp((c - i + 0.34) / 0.34) : 1, e = k * k * (3 - 2 * k), leave = clamp((c - i - 0.66) / 0.34);
            const seen = k > 0 && c < i + 1.02;
            f.style.visibility = seen ? "visible" : "hidden";
            f.style.clipPath = i && k < 1 ? DOORS[FORMATS[i].door](e, W, H) : "none";
            (f.firstElementChild as HTMLElement).style.transform = `scale(${(1.28 - 0.28 * e + leave * leave * 0.55).toFixed(4)})`;
          });
          const now = Math.min(n - 1, Math.floor(c + 0.12));
          clips.forEach((_, i) => run(i, live && i === now)); // one film at a time
          if (now !== on) {
            on = now;
            copies.forEach((x, i) => (x.dataset.on = String(i === now)));
            tabs.forEach((x, i) => x.setAttribute("aria-current", String(i === now)));
          }
          tabs.forEach((x, i) => x.style.setProperty("--k", clamp(c - i).toFixed(3)));
        };
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onRefresh: size });
        ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; if (!live) free(); } });
        let was = -1;
        const tick = (_: number, ms: number) => {
          if (!live) { was = -1; return; }
          at = Math.abs(st.progress - at) > 0.4 ? st.progress : damp(at, st.progress, 11, Math.min(0.05, ms / 1000));
          if (at === was) return;
          was = at;
          place(at);
        };
        const go = tabs.map((t, i) => {
          const f = () => scrollTo(st.start + ((i + 0.25) / n) * (st.end - st.start));
          t.addEventListener("click", f);
          return () => t.removeEventListener("click", f);
        });
        place(0);
        gsap.ticker.add(tick);
        return () => {
          gsap.ticker.remove(tick);
          go.forEach((f) => f());
          free();
          films.forEach((f) => f.removeAttribute("style"));
        };
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="formats" data-scene="cut" data-name="What we make" className="worlds" style={{ "--n": n } as CSSProperties} aria-labelledby="formats-title">
      <div className="pin">
        <h2 id="formats-title" className="sr">What we make</h2>
        {FORMATS.map((f) => (
          <div key={f.id} className="world" aria-hidden="true">
            <div className="world-film">
              <picture>
                <source media={UPRIGHT} srcSet={`/films/${f.id}-tall.webp`} />
                <img src={`/films/${f.id}.webp`} alt="" loading="lazy" decoding="async" />
              </picture>
              <video data-film={f.id} muted loop playsInline preload="none" tabIndex={-1} onPlaying={(e) => void (e.currentTarget.dataset.on = "")} />
            </div>
          </div>
        ))}
        <div className="world-copies">
          {FORMATS.map((f, i) => (
            <article key={f.id} className="world-copy" data-on={i === 0}>
              <h3><span><i>{f.title}</i></span></h3>
              <p>{f.text}</p>
              <ul>{f.makes.map((m) => <li key={m}>{m}</li>)}</ul>
              <a className="btn btn-lit" data-magnet="" href="#contact" data-kind={f.kind}>{f.cta}</a>
            </article>
          ))}
        </div>
        <div className="world-tabs">
          {FORMATS.map((f) => <button key={f.id} type="button">{f.title}</button>)}
        </div>
      </div>
    </section>
  );
}
