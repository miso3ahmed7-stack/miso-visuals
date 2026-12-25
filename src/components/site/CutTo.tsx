"use client";
import { useEffect, useRef } from "react";
import { gsap, reducedMotion, scroller, ScrollTrigger } from "./motion";

/** In-page links cut to their scene like an edit: shutters close, the name flashes up, they open on the new shot. */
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
      name.textContent = a.textContent;
      tl = gsap
        .timeline({ onStart: () => void (el.dataset.on = "true"), onComplete: () => { delete el.dataset.on; } })
        .fromTo(".cut-t", { yPercent: -101 }, { yPercent: 0, duration: 0.42, ease: "power4.inOut" }, 0)
        .fromTo(".cut-d", { yPercent: 101 }, { yPercent: 0, duration: 0.42, ease: "power4.inOut" }, 0)
        .fromTo(".cut-line", { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.4, ease: "power3.out" }, 0.3)
        .fromTo(name, { opacity: 0, rotateX: -90, scale: 0.8 }, { opacity: 1, rotateX: 0, scale: 1, duration: 0.4, ease: "back.out(1.6)" }, 0.34)
        .add(() => {
          const y = to.getBoundingClientRect().top + scrollY;
          if (scroller.lenis) scroller.lenis.scrollTo(y, { immediate: true, force: true });
          else scrollTo(0, y);
          ScrollTrigger.update();
          history.replaceState(null, "", a.hash);
          to.tabIndex = -1;
          to.focus({ preventScroll: true });
        }, 0.5)
        .to(name, { opacity: 0, scale: 1.5, duration: 0.25, ease: "power2.in" }, 0.86)
        .to(".cut-line", { opacity: 0, duration: 0.2 }, 0.98)
        .to(".cut-t", { yPercent: -101, duration: 0.6, ease: "power4.inOut" }, 0.95)
        .to(".cut-d", { yPercent: 101, duration: 0.6, ease: "power4.inOut" }, 0.95);
    };
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("click", click);
      tl?.kill();
    };
  }, []);
  return <div ref={ref} className="cutto" aria-hidden="true"><i className="cut-t" /><i className="cut-d" /><i className="cut-line" /><b /></div>;
}
