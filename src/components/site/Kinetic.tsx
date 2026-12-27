"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { isPhone, reducedMotion } from "./motion";

const REST = 104, NARROW = 56, WIDE = 150;

/**
 * The wordmark as living type. Letters open up under the cursor and their neighbours give way; the
 * underscore is a flexible bar that takes up whatever is left, so the line always runs edge to edge.
 */
export default function Kinetic({ brand }: { brand: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const cut = brand.indexOf("_");
  const [left, right] = cut > 0 ? [brand.slice(0, cut), brand.slice(cut + 1)] : [brand, ""];

  useEffect(() => {
    if (reducedMotion() || isPhone()) return; // set at its resting width by the stylesheet, so the name is sharp at first paint
    const el = ref.current!;
    const letters = [...el.querySelectorAll<HTMLElement>("i")];
    const now = letters.map(() => NARROW), shown = letters.map(() => 0);
    const at = { x: 0, y: 0, on: false };
    let raf = 0, start = 0, mid: { x: number; y: number }[] = [];
    const size = () => { mid = letters.map((l) => { const r = l.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 + scrollY }; }); };
    const tick = (t: number) => {
      start ||= t;
      const age = t - start, reach = Math.max(180, innerWidth * 0.17);
      let busy = age < 1500;
      letters.forEach((l, i) => {
        // On arrival each letter opens from condensed to its resting width, one after the other.
        let to = age > i * 48 ? REST : NARROW;
        if (at.on && age > 900) {
          const near = Math.exp(-(((at.x - mid[i].x) / reach) ** 2) - (((at.y + scrollY - mid[i].y) / (reach * 1.3)) ** 2));
          const pull = Math.exp(-(((at.y + scrollY - mid[i].y) / (reach * 1.3)) ** 2));
          to = REST + (WIDE - REST) * near - (REST - 74) * pull * (1 - near);
        }
        now[i] += (to - now[i]) * (age < 1400 ? 0.085 : 0.1);
        if (Math.abs(to - now[i]) > 0.2) busy = true;
        if (Math.abs(now[i] - shown[i]) > 0.15) {
          shown[i] = now[i];
          l.style.fontVariationSettings = `"wdth" ${now[i].toFixed(1)}`;
        }
      });
      raf = busy ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { raf ||= requestAnimationFrame(tick); };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || scrollY > innerHeight) return;
      Object.assign(at, { x: e.clientX, y: e.clientY, on: true });
      wake();
    };
    const out = () => { at.on = false; wake(); };
    let dead = false;
    void document.fonts.ready.then(() => { if (!dead) { size(); wake(); } });
    addEventListener("resize", size);
    addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", out);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
      removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", out);
    };
  }, []);

  const word = (w: string, from: number) => [...w].map((c, i) => <i key={i} style={{ "--i": from + i } as CSSProperties}>{c}</i>);
  return (
    <span ref={ref} className="kin" aria-hidden="true">
      <span className="kin-l">{word(left, 0)}{right && <b className="kin-bar" />}</span>
      {right && <span className="kin-r">{word(right, left.length)}</span>}
    </span>
  );
}
