"use client";
import { useEffect, useRef } from "react";
import { gsap, reducedMotion, scroller, ScrollTrigger } from "./motion";

/** In-page links travel behind one curtain: it rises with the name of the section, and lifts off the new scene. */
export default function CutTo() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const el = ref.current!;
    const name = el.querySelector("b")!;
    let tl: gsap.core.Timeline | null = null;
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
      const to = a && document.querySelector<HTMLElement>(a.getAttribute("href")!);
      if (!to) return;
      e.preventDefault();
      if (tl?.isActive()) return;
      name.textContent = to.dataset.name ?? a.textContent;
      tl = gsap
        .timeline({ onStart: () => void (el.dataset.on = "true"), onComplete: () => { delete el.dataset.on; } })
        .fromTo(".cut-sheet", { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.55, ease: "expo.inOut" }, 0)
        .fromTo(name, { yPercent: 110 }, { yPercent: 0, duration: 0.55, ease: "expo.out" }, 0.3)
        .add(() => {
          const y = to.getBoundingClientRect().top + scrollY;
          if (scroller.lenis) scroller.lenis.scrollTo(y, { immediate: true, force: true });
          else scrollTo(0, y);
          ScrollTrigger.update();
          history.replaceState(null, "", a.hash);
          to.tabIndex = -1;
          to.focus({ preventScroll: true });
        }, 0.6)
        .to(name, { yPercent: -110, duration: 0.4, ease: "expo.in" }, 0.72)
        .to(".cut-sheet", { clipPath: "inset(0% 0% 100% 0%)", duration: 0.65, ease: "expo.inOut" }, 0.86);
    };
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("click", click);
      tl?.kill();
    };
  }, []);
  return <div ref={ref} className="cutto" aria-hidden="true"><div className="cut-sheet"><span><b /></span></div></div>;
}
