"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import Kinetic from "./Kinetic";
import { gsap, MOTION_OK, reducedMotion, ScrollTrigger, useGSAP } from "./motion";
import Rich from "./Rich";

/** The reel fills the first screen. Scrolling closes the frame down to the brand's line, and the statement plays under it. */
export default function Hero({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const cut = s.brand.indexOf("_");
  const long = Math.max(cut, s.brand.length - cut - 1);

  // The still is there at first paint; the moving reel joins once the page is ready, in the size this screen needs.
  useEffect(() => {
    const v = film.current!;
    const save = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reducedMotion() || save) return;
    const load = () => {
      v.src = innerWidth < 861 ? "/reel/tall.mp4" : "/reel/wide.mp4";
      v.play().catch(() => {});
    };
    const t = setTimeout(load, document.readyState === "complete" ? 150 : 700);
    const st = ScrollTrigger.create({ trigger: root.current, start: "top top", end: "38% top", onToggle: (x) => { if (v.src) { if (x.isActive) v.play().catch(() => {}); else v.pause(); } } });
    return () => { clearTimeout(t); st.kill(); };
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.set(".intro [data-w]", { opacity: 0.13 });
        gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: true } })
          .fromTo(".hero-reel", { clipPath: "inset(0% 0% 0% 0%)" }, { clipPath: "inset(24% 4% 75.6% 4%)", duration: 0.34, ease: "power3.inOut" }, 0)
          .fromTo(".hero-reel > *", { scale: 1 }, { scale: 1.16, duration: 0.34 }, 0)
          .to(".hero-copy", { yPercent: -22, autoAlpha: 0, duration: 0.15, ease: "power1.in" }, 0)
          .fromTo(".hero-line", { opacity: 0 }, { opacity: 1, duration: 0.05 }, 0.27)
          .fromTo(".intro", { y: 90, opacity: 0 }, { y: 0, opacity: 1, duration: 0.14, ease: "power2.out" }, 0.27)
          .to(".intro [data-w]", { opacity: 1, stagger: 0.014, duration: 0.04 }, 0.38)
          .to(".hero-line", { scaleX: 0, duration: 0.14, ease: "power2.inOut" }, 0.86)
          .to(".intro", { y: -50, opacity: 0, duration: 0.1, ease: "power1.in" }, 0.9);
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="top" data-scene="hero" className="hero">
      <div className="pin">
        <div className="hero-reel" aria-hidden="true">
          <picture>
            <source media="(max-width: 860px)" srcSet="/reel/tall.webp" />
            <img src="/reel/wide.webp" alt="" fetchPriority="high" width="1440" height="810" />
          </picture>
          <video ref={film} muted loop playsInline preload="none" onPlaying={(e) => void (e.currentTarget.dataset.on = "")} tabIndex={-1} />
        </div>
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
