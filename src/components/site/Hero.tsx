"use client";
import { useRef, type CSSProperties } from "react";
import { isCutout } from "@/lib/media";
import type { SiteSettings } from "@/lib/types";
import { gsap, MOTION_OK, stage, useGSAP } from "./motion";
import Rich from "./Rich";
import Wordmark3D from "./Wordmark3D";

/** The underscore in the wordmark is the light: it stretches into a flare, then opens like an aperture. */
export default function Hero({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const cut = s.brand.indexOf("_");
  const [left, right] = cut > 0 ? [s.brand.slice(0, cut), s.brand.slice(cut + 1)] : [s.brand, ""];
  const vars = { "--n": s.brand.length, "--m": Math.max(left.length + 1.2, right.length) } as CSSProperties;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!;
        const pin = el.querySelector<HTMLElement>(".pin")!;
        const bar = el.querySelector<HTMLElement>(".wm-bar")!;
        const ap = el.querySelector<HTMLElement>(".aperture")!;
        const box = { t: 0, r: 0, b: 0, l: 0, on: 0, line: 0 };
        const start = () => {
          const p = pin.getBoundingClientRect(), b = bar.getBoundingClientRect();
          return { t: ((b.top - p.top) / p.height) * 100, b: ((p.bottom - b.bottom) / p.height) * 100, l: ((b.left - p.left) / p.width) * 100, r: ((p.right - b.right) / p.width) * 100 };
        };
        const paint = () => {
          ap.style.clipPath = `inset(${box.t}% ${box.r}% ${box.b}% ${box.l}%)`;
          ap.style.visibility = box.on ? "visible" : "hidden";
          bar.style.opacity = box.on ? "0" : "1";
          stage.line = box.line;
          // The slit burns bright, then the room behind it takes over as it opens.
          ap.style.setProperty("--slit", String(Math.max(0, 1 - (100 - box.t - box.b) / 16)));
          stage.gap = Math.max(0, 0.5 - (box.t + box.b) / 200);
        };
        gsap.set(".aperture [data-w]", { opacity: 0.16 });
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          onUpdate() {
            stage.hero = this.progress();
            paint();
          },
          scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true },
        });
        const v = (k: "t" | "r" | "b" | "l") => () => start()[k];
        tl.set(box, { on: 1 }, 0.005)
          .fromTo(box, { t: v("t"), b: v("b"), l: v("l"), r: v("r") }, { t: 49.7, b: 49.7, l: 0, r: 0, duration: 0.16, ease: "power2.inOut" }, 0.005)
          .to(box, { line: 1, duration: 0.12 }, 0.04)
          .to(".wm-l", { xPercent: -130, opacity: 0, duration: 0.17, ease: "power2.in" }, 0)
          .to(".wm-r", { xPercent: 130, opacity: 0, duration: 0.17, ease: "power2.in" }, 0)
          .to(".hero-man", { scale: 1.22, yPercent: 4, duration: 0.19, ease: "power1.in" }, 0)
          .to(".hero-man", { opacity: 0, duration: 0.07 }, 0.13)
          .to(".hero-foot", { yPercent: 40, opacity: 0, duration: 0.09 }, 0)
          .to(box, { t: 0, b: 0, duration: 0.15, ease: "power3.inOut" }, 0.18)
          .fromTo(".aperture-in", { opacity: 0 }, { opacity: 1, duration: 0.03 }, 0.19)
          .fromTo(".aperture-in", { scale: 1.35 }, { scale: 1, duration: 0.22, ease: "power2.out" }, 0.18)
          .to(".aperture [data-w]", { opacity: 1, stagger: 0.012, duration: 0.03 }, 0.32)
          .to(".aperture-in", { scale: 0.82, duration: 0.14, ease: "power2.in" }, 0.8)
          .to(box, { t: 49.8, b: 49.8, duration: 0.13, ease: "power3.inOut" }, 0.8)
          .to(box, { l: 50, r: 50, line: 0, duration: 0.07, ease: "power2.in" }, 0.93);
        return () => {
          stage.line = 0;
          stage.gap = 0;
          ap.removeAttribute("style");
          bar.style.opacity = "";
        };
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="top" data-scene="hero" className={isCutout(s.about.imageUrl) ? "hero has-man" : "hero"}>
      <div className="pin">
        {isCutout(s.about.imageUrl) && (
          // eslint-disable-next-line @next/next/no-img-element
          <div className="hero-man"><img src={s.about.imageUrl} alt="" fetchPriority="high" data-tilt="" /></div>
        )}
        <h1 className="wm" style={vars} aria-label={`${s.brand} — ${s.ownerName}, ${s.role}`}>
          <span className="wm-l" aria-hidden="true"><i>{left}</i></span>
          {right && <span className="wm-bar" aria-hidden="true" />}
          {right && <span className="wm-r" aria-hidden="true"><i>{right}</i></span>}
        </h1>
        <Wordmark3D hero={root} />
        <div className="hero-foot">
          <p className="statement">{s.hero.statementLine1}<br />{s.hero.statementLine2}</p>
          <p className="hero-sub">{s.hero.subtitle}</p>
          <p className="hero-who"><b>{s.ownerName}</b>{s.role}</p>
        </div>
        <div className="aperture">
          <div className="aperture-in">
            <p className="cut-text"><Rich text={s.intro.text} /></p>
          </div>
        </div>
      </div>
    </section>
  );
}
