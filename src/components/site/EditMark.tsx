"use client";
import { useEffect, useRef } from "react";
import { gsap, reducedMotion } from "./motion";

/**
 * The cursor is a timeline playhead. It says what a press will do over film ("Play", "Drag"), shrinks to a
 * point over links so the button can answer instead, and pulls [data-magnet] buttons a few pixels towards it.
 */
export default function EditMark() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const el = ref.current!, word = el.querySelector("b")!, root = document.documentElement;
    const at = { x: -100, y: -100, tx: 0, ty: 0, tilt: 0 };
    let shown = false, touch = false, hide: ReturnType<typeof setTimeout>, held: HTMLElement | null = null;
    const pull = { x: 0, y: 0 };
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
      const say = t?.closest<HTMLElement>("[data-say]")?.dataset.say ?? (t?.closest("input[type=range]") ? "Drag" : "");
      if (say) word.textContent = say;
      el.dataset.mode = say ? "say" : t?.closest("a, button, label, summary") ? "point" : "play";
      // Embedded players, form fields and open dialogs keep the normal cursor.
      show(!t?.closest("iframe, dialog, video[controls], textarea, input:not([type=range])"));
    };
    const drop = () => {
      if (!held) return;
      const h = held;
      held = null;
      gsap.to(h, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.45)", overwrite: true, clearProps: "transform" });
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      touch = false;
      to(e.clientX, e.clientY, e.target);
      const m = (e.target as Element).closest?.<HTMLElement>("[data-magnet]") ?? null;
      if (m !== held) { drop(); if (m) { held = m; gsap.killTweensOf(m); } }
      if (m) {
        const r = m.getBoundingClientRect();
        pull.x = (e.clientX - r.left - r.width / 2) * 0.22;
        pull.y = (e.clientY - r.top - r.height / 2) * 0.3;
        gsap.to(m, { x: pull.x, y: pull.y, duration: 0.5, ease: "power3.out", overwrite: true });
      }
    };
    const finger = (e: TouchEvent) => {
      clearTimeout(hide);
      touch = true;
      const f = e.touches[0];
      to(f.clientX, f.clientY - 58, null);
    };
    const lift = () => { hide = setTimeout(() => show(false), 400); };
    const leave = (e: MouseEvent) => { if (!e.relatedTarget) { show(false); drop(); } };
    const press = () => { el.dataset.down = ""; setTimeout(() => delete el.dataset.down, 180); };

    const lean = { x: 0, y: 0 };
    const tilts = [...document.querySelectorAll<HTMLElement>("[data-tilt]")];
    const tick = () => {
      if (!shown) return;
      const px = at.x;
      at.x += (at.tx - at.x) * 0.42;
      at.y += (at.ty - at.y) * 0.42;
      at.tilt += (gsap.utils.clamp(-18, 18, (at.x - px) * -0.7) - at.tilt) * 0.16;
      el.style.transform = `translate3d(${at.x}px,${at.y}px,0) rotate(${at.tilt.toFixed(2)}deg)`;
      const lx = (at.tx / innerWidth) * 2 - 1 - lean.x, ly = (at.ty / innerHeight) * 2 - 1 - lean.y;
      if (touch || Math.abs(lx) + Math.abs(ly) < 0.002) return;
      lean.x += lx * 0.06;
      lean.y += ly * 0.06;
      for (const t of tilts) {
        t.style.setProperty("--ry", `${(lean.x * 5).toFixed(2)}deg`);
        t.style.setProperty("--rx", `${(lean.y * -3.5).toFixed(2)}deg`);
      }
    };
    gsap.ticker.add(tick);
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", press, { passive: true });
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
      removeEventListener("pointerdown", press);
      removeEventListener("touchstart", finger);
      removeEventListener("touchmove", finger);
      removeEventListener("touchend", lift);
      removeEventListener("touchcancel", lift);
      document.removeEventListener("mouseout", leave);
    };
  }, []);
  return <div ref={ref} className="mark" data-on="false" data-mode="play" aria-hidden="true"><svg viewBox="0 0 22 26"><path d="M1 0h20v14L11 25 1 14z" /></svg><b /></div>;
}
