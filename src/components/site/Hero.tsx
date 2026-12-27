"use client";
import { useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import Kinetic from "./Kinetic";
import { clamp, gsap, MOTION_OK, useGSAP, whenIdle } from "./motion";
import Rich from "./Rich";

/** Frames of the camera coming apart (public/camera): a wide set, and one composed upright for phones. */
const SETS = { wide: { dir: "w", n: 60, w: 1920, h: 1080 }, tall: { dir: "s", n: 48, w: 900, h: 1600 } };
/** What each part stands for. Points are fractions of the picture, first in the wide one, then in the upright one. */
const PARTS = [
  { x: 0.205, y: 0.55, tx: 0.36, ty: 0.283, name: "Creative direction" },
  { x: 0.3, y: 0.41, up: true, tx: 0.4, ty: 0.328, name: "Editing" },
  { x: 0.5, y: 0.45, up: true, tx: 0.54, ty: 0.44, name: "Motion design" },
  { x: 0.672, y: 0.485, up: true, tx: 0.505, ty: 0.535, left: true, name: "Colour and VFX" },
  { x: 0.9, y: 0.7, tx: 0.59, ty: 0.66, left: true, name: "Quality control" },
];

/**
 * A cinema camera rests in the first screen. Scrolling takes it apart, one piece per discipline, under the visitor's
 * control; then the frame closes to the brand's line and the statement plays under it.
 */
export default function Hero({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const plate = useRef<HTMLCanvasElement>(null);
  const cut = s.brand.indexOf("_");
  const long = Math.max(cut, s.brand.length - cut - 1);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, canvas = plate.current!, c = canvas.getContext("2d")!, set = matchMedia("(max-width: 860px) and (orientation: portrait)").matches ? SETS.tall : SETS.wide, SHOTS = set.n;
        const shots: HTMLImageElement[] = [], ready: boolean[] = [];
        const state = { f: 0 };
        let shown = -1, dead = false;
        /** The nearest frame that has arrived, so scrolling early is coarse rather than blank. */
        const nearest = (i: number) => { for (let d = 0; d < SHOTS; d++) { if (ready[i - d]) return i - d; if (ready[i + d]) return i + d; } return -1; };
        const paint = () => {
          const i = nearest(Math.round(clamp(state.f) * (SHOTS - 1)));
          canvas.style.opacity = state.f > 0.004 && i >= 0 ? "1" : "0";
          if (i < 0 || i === shown) return;
          shown = i;
          c.drawImage(shots[i], 0, 0, canvas.width, canvas.height);
        };
        canvas.width = set.w;
        canvas.height = set.h;
        // A rough set first (every eighth frame), then the ones between.
        const order = [8, 4, 2, 1].flatMap((n) => Array.from({ length: SHOTS }, (_, i) => i).filter((i) => i % n === 0 && (n === 8 || i % (n * 2) !== 0)));
        let next = 0;
        const fetchOne = () => {
          if (dead || next >= order.length) return;
          const i = order[next++], im = new Image();
          im.decoding = "async";
          im.onload = () => { shots[i] = im; ready[i] = true; shown = -1; paint(); fetchOne(); };
          im.onerror = fetchOne;
          im.src = `/camera/${set.dir}/${String(i + 1).padStart(2, "0")}.webp`;
        };
        const begin = () => whenIdle(() => { for (let k = 0; k < 4; k++) fetchOne(); });
        const wait = setTimeout(begin, 900);

        gsap.set(".intro [data-w]", { opacity: 0.13 });
        gsap.timeline({ defaults: { ease: "none" }, onUpdate: paint, scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: 0.35 } })
          .to(".hero-copy", { yPercent: -18, autoAlpha: 0, duration: 0.09, ease: "power1.in" }, 0.01)
          .to(".hero-shade", { opacity: 0, duration: 0.12 }, 0.02)
          .to(state, { f: 1, duration: 0.42, ease: "power1.inOut" }, 0.02)
          .fromTo(".hero-claim", { autoAlpha: 0, y: 46 }, { autoAlpha: 1, y: 0, duration: 0.09, ease: "power3.out" }, 0.27)
          .fromTo(".part", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05, stagger: 0.022 }, 0.38)
          .fromTo(".part i", { "--k": 0 }, { "--k": 1, duration: 0.06, stagger: 0.022, ease: "power2.out" }, 0.37)
          .to(".part, .hero-claim", { autoAlpha: 0, duration: 0.05 }, 0.585)
          .fromTo(".hero-reel", { clipPath: "inset(0% 0% 0% 0%)" }, { clipPath: "inset(24% 4% 75.6% 4%)", duration: 0.15, ease: "power3.inOut" }, 0.6)
          .fromTo(".hero-line", { opacity: 0 }, { opacity: 1, duration: 0.03 }, 0.72)
          .fromTo(".intro", { y: 90, opacity: 0 }, { y: 0, opacity: 1, duration: 0.07, ease: "power2.out" }, 0.72)
          .to(".intro [data-w]", { opacity: 1, stagger: 0.0068, duration: 0.02 }, 0.765)
          .to(".hero-line", { scaleX: 0, duration: 0.07, ease: "power2.inOut" }, 0.93)
          .to(".intro", { y: -50, opacity: 0, duration: 0.05, ease: "power1.in" }, 0.95);
        return () => { dead = true; clearTimeout(wait); };
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="top" data-scene="hero" className="hero">
      <div className="pin">
        <div className="hero-reel">
          <div className="hero-stage" aria-hidden="true">
            {/* Two exposures of the same frame: the second adds a key light, which breathes in and out over the first. */}
            {["a", "b"].map((k) => (
              <picture key={k} className={`rest rest-${k}`}>
                <source media="(max-width: 860px) and (orientation: portrait)" srcSet={`/camera/rest-tall-${k}.webp`} />
                <img src={`/camera/rest-${k}.webp`} srcSet={`/camera/rest-${k}.webp 1920w, /camera/rest-${k}-2x.webp 2560w`} sizes="max(100vw, 178svh)" alt="" fetchPriority={k === "a" ? "high" : "low"} width="1920" height="1080" />
              </picture>
            ))}
            <canvas ref={plate} />
            {PARTS.map((p) => <span key={p.name} className={`part${p.up ? " up" : ""}${p.left ? " left" : ""}`} style={{ "--x": p.x, "--y": p.y, "--tx": p.tx, "--ty": p.ty } as CSSProperties}><i /><b>{p.name}</b></span>)}
          </div>
          <div className="hero-shade" aria-hidden="true" />
        </div>
        <p className="hero-claim">One team behind every frame.</p>
        <span className="hero-line" aria-hidden="true" />
        <div className="hero-copy">
          <p className="hero-sub">{s.hero.subtitle}</p>
          <h1 className="wm" style={{ "--n": s.brand.length, "--m": long + 0.1 } as CSSProperties} aria-label={`${s.brand}. ${s.hero.statementLine1} ${s.hero.statementLine2}`}><Kinetic brand={s.brand} /></h1>
          <div className="hero-foot">
            <p className="statement">{s.hero.statementLine1}<br />{s.hero.statementLine2}</p>
            <div className="hero-cta">
              <a className="btn btn-lit" data-magnet="" href="#contact">Start a project</a>
              <a className="btn" data-magnet="" href="#work">See the work</a>
            </div>
          </div>
        </div>
        <p className="intro"><Rich text={s.intro.text} /></p>
      </div>
    </section>
  );
}
