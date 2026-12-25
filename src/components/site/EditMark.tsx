"use client";
import { useEffect, useRef } from "react";
import { gsap, reducedMotion } from "./motion";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The editor's playhead, carried by the visitor's hand. It scrubs a timecode as it moves, turns into
 * scissors over anything clickable, and makes a cut on every press. On touch it rides above the finger.
 * It also gives [data-tilt] elements their 3D lean.
 */
export default function EditMark() {
  const ref = useRef<HTMLDivElement>(null);
  const code = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const el = ref.current!;
    const root = document.documentElement;
    const at = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2, lean: 0 };
    let shown = false, touch = false, hide: ReturnType<typeof setTimeout>;
    const show = (on: boolean) => {
      if (on === shown) return;
      shown = on;
      el.dataset.on = String(on);
      root.classList.toggle("has-mark", on && !touch);
      if (on) { at.x = at.tx; at.y = at.ty; }
    };
    const to = (x: number, y: number, target: EventTarget | null) => {
      at.tx = x;
      at.ty = y;
      const t = target instanceof Element ? target : null;
      el.dataset.mode = t?.closest("input[type=range]") ? "drag" : t?.closest("a, button") ? "cut" : "play";
      // Embedded players and open dialogs keep the normal cursor.
      show(!t?.closest("iframe, dialog, video[controls]"));
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      touch = false;
      to(e.clientX, e.clientY, e.target);
    };
    const finger = (e: TouchEvent) => {
      clearTimeout(hide);
      touch = true;
      el.dataset.touch = "true";
      const f = e.touches[0];
      to(f.clientX, f.clientY - 58, e.target);
    };
    const lift = () => { hide = setTimeout(() => show(false), 500); };
    const snip = (e: PointerEvent) => {
      if (!shown && e.pointerType !== "touch") return;
      const s = document.createElement("i");
      s.className = "snip";
      s.style.left = `${e.clientX}px`;
      s.style.top = `${e.clientY}px`;
      s.onanimationend = () => s.remove();
      document.body.append(s);
      el.classList.remove("snap");
      void el.offsetWidth;
      el.classList.add("snap");
    };
    const leave = (e: MouseEvent) => { if (!e.relatedTarget) show(false); };

    const tilts = [...document.querySelectorAll<HTMLElement>("[data-tilt]")];
    const lean = { x: 0, y: 0 };
    const tick = () => {
      const px = at.x;
      at.x += (at.tx - at.x) * (touch ? 0.5 : 0.38);
      at.y += (at.ty - at.y) * (touch ? 0.5 : 0.38);
      at.lean += (gsap.utils.clamp(-28, 28, (at.x - px) * -1.1) - at.lean) * 0.18;
      lean.x += ((at.tx / innerWidth) * 2 - 1 - lean.x) * 0.06;
      lean.y += ((at.ty / innerHeight) * 2 - 1 - lean.y) * 0.06;
      if (shown) {
        el.style.transform = `translate3d(${at.x}px,${at.y}px,0) rotate(${at.lean}deg)`;
        const f = Math.max(0, Math.round((at.x / innerWidth) * 60 * 24));
        if (code.current) code.current.textContent = `00:${pad(Math.floor(f / 24))}:${pad(f % 24)}`;
      }
      for (const t of tilts) {
        t.style.setProperty("--ry", `${(lean.x * 9).toFixed(2)}deg`);
        t.style.setProperty("--rx", `${(lean.y * -6).toFixed(2)}deg`);
      }
    };
    gsap.ticker.add(tick);
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", snip, { passive: true });
    addEventListener("touchstart", finger, { passive: true });
    addEventListener("touchmove", finger, { passive: true });
    addEventListener("touchend", lift, { passive: true });
    addEventListener("touchcancel", lift, { passive: true });
    document.addEventListener("mouseout", leave);
    return () => {
      gsap.ticker.remove(tick);
      clearTimeout(hide);
      root.classList.remove("has-mark");
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", snip);
      removeEventListener("touchstart", finger);
      removeEventListener("touchmove", finger);
      removeEventListener("touchend", lift);
      removeEventListener("touchcancel", lift);
      document.removeEventListener("mouseout", leave);
    };
  }, []);
  return (
    <div ref={ref} className="mark" data-mode="play" aria-hidden="true">
      <svg className="mark-play" viewBox="0 0 24 92"><path d="M3 2h18v13l-9 9-9-9z" /><path d="M10.7 20h2.6v70h-2.6z" /></svg>
      <svg className="mark-cut" viewBox="0 0 48 48">
        <g className="blade-a"><path d="M24 25 43 6" /><circle cx="14" cy="35" r="6" /><path d="m18.5 30.5 5.5-5.5" /></g>
        <g className="blade-b"><path d="M24 25 5 6" /><circle cx="34" cy="35" r="6" /><path d="M29.5 30.5 24 25" /></g>
      </svg>
      <svg className="mark-drag" viewBox="0 0 64 40"><path d="M22 8 8 20l14 12M42 8l14 12-14 12" /><path d="M32 4v32" /></svg>
      <span ref={code} className="mark-code">00:00:00</span>
    </div>
  );
}
