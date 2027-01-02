"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { clamp, damp, gsap, reducedMotion, tilt } from "./motion";

const two = (n: number) => String(n).padStart(2, "0");
/** The time where the visitor is, in frames of film. */
const now = () => { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds(), Math.floor((d.getMilliseconds() / 1000) * 24)].map(two).join(":"); };
/** Seconds the timecode stands still after a clap, as on a real one, so that the frame of the clap can be read. */
const HOLD = 1100;

/**
 * A smart slate, photographed in Blender (blender/slate.py), that takes down the brief as it is given: the clock runs in
 * frames, each answer is written onto the board, and once it has what it needs it claps. Everything on it is also in the
 * form beside it, so it is kept from screen readers.
 */
export default function Slate({ kind, when, code, take: fixed, ready: given }: { kind: string; when: string; /** A fixed timecode in place of the clock. */ code?: string; take?: number; /** Clap as soon as it is seen. */ ready?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const hold = useRef(0), claps = useRef(0);
  const [shut, setShut] = useState(false);
  const [take, setTake] = useState(1);
  const ready = given ?? !!(kind && when);

  useEffect(() => {
    if (!ready) return setShut(false);
    setShut(false);
    const wait = setTimeout(() => {
      setShut(true);
      claps.current++;
      setTake(claps.current);
      hold.current = performance.now() + HOLD;
      if (!reducedMotion()) try { navigator.vibrate?.(16); } catch {}
    }, claps.current ? 460 : 260);
    return () => clearTimeout(wait);
  }, [ready, kind, when]);

  useEffect(() => {
    const el = root.current!, cells = [...clock.current!.children] as HTMLElement[];
    let near = false, last = "", yaw = 0, pitch = 0, x = 0, y = 0, was = "";
    const write = (s: string) => { if (s === last) return; [...s].forEach((c, i) => { if (c !== last[i]) cells[i].style.setProperty("--d", c === ":" ? "10" : c); }); last = s; };
    write(code ?? now());
    if (reducedMotion()) return;
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; });
    const aim = (e: PointerEvent) => { if (e.pointerType === "mouse") { x = (e.clientX / innerWidth) * 2 - 1; y = (e.clientY / innerHeight) * 2 - 1; } };
    const tick = (_: number, ms: number) => {
      if (!near || document.hidden) return;
      if (!code && performance.now() > hold.current) write(now());
      const dt = Math.min(0.05, ms / 1000);
      yaw = damp(yaw, clamp(x + tilt.x, -1, 1), 5, dt);
      pitch = damp(pitch, clamp(y + tilt.y, -1, 1), 5, dt);
      const next = `perspective(1100px) rotateX(${(5 - pitch * 7).toFixed(2)}deg) rotateY(${(-7 + yaw * 12).toFixed(2)}deg)`;
      if (next !== was) { el.style.transform = was = next; el.style.setProperty("--g", `${(50 + yaw * 42).toFixed(1)}%`); }
    };
    io.observe(el);
    addEventListener("pointermove", aim, { passive: true });
    gsap.ticker.add(tick);
    return () => { io.disconnect(); removeEventListener("pointermove", aim); gsap.ticker.remove(tick); };
  }, [code]);

  // On a phone it stays at the top while the answers below it are given; from then on it needs a dark of its own behind it.
  useEffect(() => {
    const el = root.current!.parentElement!, io = new IntersectionObserver(([e]) => { el.toggleAttribute("data-stuck", e.intersectionRatio < 1 && e.boundingClientRect.top < 20); }, { threshold: [0, 1], rootMargin: "-9px 0px 200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const field = (name: string, value: string) => <b className={`slate-${name}`}>{value ? <i key={value}>{value}</i> : <u />}</b>;
  /* eslint-disable @next/next/no-img-element */
  return (
    <div className="slate" aria-hidden="true">
      <div ref={root} className="slate-in" data-shut={shut}>
        <img className="slate-board" src="/shot/slate-board.webp" alt="" loading="lazy" decoding="async" />
        <span ref={clock} className="slate-clock">{Array.from({ length: 11 }, (_, i) => <i key={i} data-colon={i % 3 === 2 || undefined} style={{ "--d": i % 3 === 2 ? 10 : 0 } as CSSProperties} />)}</span>
        {field("kind", kind)}
        {field("when", when)}
        <b className="slate-take"><i key={take}>{fixed ?? take}</i></b>
        <img className="slate-stick" src="/shot/slate-stick.webp" alt="" loading="lazy" decoding="async" />
      </div>
    </div>
  );
}
