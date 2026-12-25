"use client";
import { useEffect, useRef, useState } from "react";
import type { Actor, Pose } from "./guide-scene";
import { clamp, gsap, reducedMotion, stage } from "./motion";

const HIDE = "mv:guide-off";
const NEXT: [string, string][] = [["top", "Intro"], ["work", "Work"], ["before-after", "Before & After"], ["process", "Process"], ["services", "Services"], ["about", "About"], ["contact", "Contact"]];

/** Where the guide should be right now: the point it stands at (its centre), its size, pose, what it looks at and says. */
type Stop = { pose?: Pose;  x: number; y: number; s?: number; key: string; say?: string; look?: [number, number]; dir?: [number, number]; ride?: boolean; side?: "left" | "right"; lift?: number };

/**
 * The little director who shows visitors around. It waves hello, surfs the light line, hops along the
 * words as they light up, points at the work, pushes the before/after blade, sits on Ahmed's shoulder
 * and dances on the WhatsApp button. Pressing it cuts to the next section.
 */
export default function Guide() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  const [next, setNext] = useState(1);
  const [off, setOff] = useState(false);

  useEffect(() => {
    if (off || reducedMotion()) return;
    try {
      if (sessionStorage.getItem(HIDE)) return setOff(true);
    } catch {}
    const el = root.current!;
    const body = link.current!;
    const talk = el.querySelector<HTMLElement>(".guide-say")!;
    const text = talk.querySelector("p")!;
    const $ = (s: string) => document.querySelector<HTMLElement>(s);
    const box = (s: string) => $(s)?.getBoundingClientRect();
    const blocks = [".hero", ".work", ".ribbons", ".thecut", ".viewer", ".process", ".services", ".stand", ".about", ".about-below", ".contact"]
      .map((s) => [s, $(s)] as const).filter((b): b is readonly [string, HTMLElement] => !!b[1]);
    const spots = NEXT.map(([id]) => document.getElementById(id));
    let actor: Actor | undefined, dead = false;
    void import("./guide-scene").then((m) => { if (!dead && canvas.current) actor = m.makeActor(canvas.current); }).catch(() => {}); // a plain CSS ball stands in

    let W = innerWidth, H = innerHeight, R = 75, small = W < 861;
    const measure = () => { W = innerWidth; H = innerHeight; small = W < 861; R = body.offsetWidth / 2; };
    measure();

    /** Centre height for feet standing on a given line. */
    const on = (floor: number, s = 1) => floor - R * 0.86 * s;
    /** Follow-the-bouncing-ball: stand on the word being lit. */
    const word = (words: NodeListOf<HTMLElement>, i: number, key: string): Stop | null => {
      const w = words[Math.min(words.length - 1, i)]?.getBoundingClientRect();
      return w ? { x: w.left + w.width / 2, y: on(w.top + w.height * 0.16, 0.4), s: 0.4, key: `${key}${i}`, look: [0, 0.7], pose: "dance" } : null;
    };
    const litWord = (sel: string, key: string) => {
      const scope = $(sel);
      if (!scope) return null;
      const words = scope.querySelectorAll<HTMLElement>("[data-w]");
      let i = -1;
      words.forEach((w) => { if (parseFloat(w.style.opacity || "0") > 0.5) i++; });
      return i < 0 || i >= words.length - 1 ? null : word(words, i, key);
    };

    const plan = (): Stop => {
      const edge = W - R * (small ? 0.8 : 1.5);
      let at = ".hero", b = blocks[0][1].getBoundingClientRect();
      for (const [name, node] of blocks) {
        const r = node.getBoundingClientRect();
        if (r.top > H * 0.55) break;
        at = name;
        b = r;
      }
      const p = clamp(-b.top / Math.max(1, b.height - H));
      switch (at) {
        case ".hero": {
          if (p < 0.03) return { x: edge, y: H * (small ? 0.665 : 0.735), s: small ? 0.85 : 1, pose: "wave", key: "hello", say: small ? "Hi. Swipe up and follow me." : "Hi. Scroll and follow me.", look: [-0.5, 0.1] };
          if (p < 0.31) return { x: W * (0.1 + 0.8 * clamp((p - 0.03) / 0.26)), y: on(H / 2), key: "line", ride: true, pose: "surf", look: [0.6, 0] };
          if (p < 0.76) {
            const words = b && document.querySelectorAll<HTMLElement>(".aperture [data-w]");
            const w = word(words, Math.max(0, Math.floor((stage.hero - 0.32) / 0.012)), "cut");
            if (w) return w;
          }
          return { x: W * 0.5, y: H * 0.78, key: "drop", look: [0, -0.6], pose: "dance" };
        }
        case ".work": {
          const f = document.querySelector('.plane[data-front="true"] .frame')?.getBoundingClientRect();
          if (f) return { x: Math.min(small ? W - R * 0.6 : edge, f.right + R * 0.95), y: Math.min(H - R, on(f.bottom, small ? 0.8 : 1)), s: small ? 0.8 : 1, pose: "point", dir: [-1, 0.25], key: "card", say: "Press the video to play it with sound.", look: [-0.9, -0.3], side: "right", lift: small ? -120 : 0 };
          return { x: small ? edge : W * 0.86, y: H * (small ? 0.26 : 0.27), pose: "point", dir: [-0.9, -0.45], key: "ring", say: p < 0.4 ? "Real frames from real edits." : undefined, look: [-0.7, 0.5] };
        }
        case ".ribbons":
          return { x: W * clamp(0.9 - (H * 0.55 - b.top) / b.height * 0.9, 0.08, 0.92), y: b.top + b.height * 0.16, key: "ribbon", ride: true, pose: "run" };
        case ".thecut": {
          const x = parseFloat($(".thecut")!.style.getPropertyValue("--x") || "50") / 100;
          return { x: x * W + R * 0.6, y: small ? H * 0.7 : on(H - 8), pose: "push", side: "right", look: [-0.9, 0], key: "blade", say: "Raw cuts on the left, the finished edit on the right.", ride: true };
        }
        case ".viewer": {
          const m = box(".monitor")!;
          return small
            ? { x: edge, y: clamp(on(m.top, 0.85), H * 0.22, H * 0.8), s: 0.85, pose: "point", dir: [-0.7, -0.8], key: "drag", say: "Your turn. Drag the line.", look: [-0.6, 0.7] }
            : { x: m.left - R * 1.15, y: clamp(m.top + m.height * 0.52, H * 0.25, H * 0.8), pose: "point", dir: [1, 0.05], key: "drag", say: "Your turn. Drag the line.", look: [0.9, 0] };
        }
        case ".process": {
          const r = box(".reel")!;
          return { x: W / 2 + (small ? 0 : 2), y: on(r.top + (small ? 0 : 6), 0.85), s: 0.85, pose: "run", key: "play", say: "This is how a piece gets made.", ride: true, side: "right", look: [0, 0.7] };
        }
        case ".services": {
          let best: DOMRect | null = null, top = -1, n = 0;
          document.querySelectorAll<HTMLElement>(".svc").forEach((r, i) => {
            const k = parseFloat(r.style.getPropertyValue("--k") || "0");
            if (k > top) { top = k; best = r.getBoundingClientRect(); n = i; }
          });
          const r = best as DOMRect | null;
          return { x: small ? edge : W * 0.61, y: r && top > 0 ? clamp(r.top + r.height * (small ? 0.24 : 0.5), H * 0.16, H * 0.88) : H * 0.4, s: small ? 0.62 : 0.85, pose: "point", dir: small ? [-1, 0.1] : [-1, 0.1], key: `svc${n}`, look: [-0.9, 0] };
        }
        case ".stand": {
          const m = box(".stand-man")!; // on the shoulder
          return { x: m.left + m.width * 0.77, y: m.top + m.height * 0.29 - R * 0.2, s: 0.82, pose: "sit", key: "shoulder", say: "Meet Ahmed. He made all of this.", look: [-0.8, -0.35], side: "right", lift: small ? 130 : 0 };
        }
        case ".about": case ".about-below":
          return litWord(".lead", "lead") ?? { x: edge, y: H * 0.76, key: "read", look: [-0.7, -0.2] };
        default: {
          const card = box(".lines a")!;
          if (card.top < H * 0.86) return { x: card.left + card.width * (small ? 0.84 : 0.82), y: on(card.top + 4), pose: "point", dir: [-0.45, -0.9], key: "end", say: "Send Ahmed a message here.", look: [-0.5, 0.8] };
          return litWord(".contact h2", "call") ?? { x: edge, y: H * 0.7, key: "wait", look: [-0.4, 0.6] };
        }
      }
    };

    const seenAt = performance.now();
    const enter = document.documentElement.dataset.seen ? 900 : 2300;
    const pos = { x: W * 0.8, y: -200, vx: 0, vy: 0, s: 1 };
    const hand = { x: 0, y: 0, t: -1e9 };
    let key = "", hop = 1, high = 0, last = seenAt, quiet = 0, dir = 0;
    const said = new Set<string>();
    const speak = (stop: Stop, now: number) => {
      if (stop.say && !said.has(stop.key)) {
        said.add(stop.key);
        text.textContent = stop.say;
        talk.dataset.on = "true";
        quiet = now + 5200;
      } else if (stop.key !== key || now > quiet) talk.dataset.on = "false";
    };
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      if (document.hidden || now - seenAt < enter) return;
      el.dataset.on = "true";
      const stop = plan();
      const tx = clamp(stop.x, R * 0.5, W - R * 0.5), ty = stop.y;
      if (stop.key !== key || now > quiet) speak(stop, now);
      if (stop.key !== key) {
        const far = Math.hypot(tx - pos.x, ty - pos.y);
        if (key && !stop.ride && far > 14) { hop = 0; high = Math.min(170, 22 + far * 0.3); }
        key = stop.key;
      }
      // A soft spring carries it; hops add the arc on top.
      const k = stop.ride ? 190 : 120, c = stop.ride ? 24 : 15;
            pos.vx += ((tx - pos.x) * k - pos.vx * c) * dt;
      pos.vy += ((ty - pos.y) * k - pos.vy * c) * dt;
      pos.x += pos.vx * dt;
      pos.y += pos.vy * dt;
      pos.s += ((stop.s ?? 1) - pos.s) * 0.12;
      hop = Math.min(1, hop + dt / 0.46);
      const up = Math.sin(hop * Math.PI) * high;
      const land = hop > 0.86 && hop < 1 ? (hop - 0.86) / 0.14 : 0;
      const speed = Math.hypot(pos.vx, pos.vy);
      const stretch = Math.min(0.1, speed / 14000) - land * 0.1;
      body.style.transform = `translate3d(${pos.x - R}px,${pos.y - R - up}px,0) scale(${(pos.s * (1 - stretch * 0.6)).toFixed(3)},${(pos.s * (1 + stretch)).toFixed(3)})`;
      const left = stop.side ? stop.side === "left" : pos.x > W * 0.5;
      const tw = talk.offsetWidth;
      const bx = clamp(left ? pos.x - R * 0.72 * pos.s - tw : pos.x + R * 0.72 * pos.s, 10, W - tw - 10);
      talk.dataset.side = left ? "left" : "right";
      talk.style.transform = `translate3d(${bx}px,${clamp(pos.y - R * pos.s * 1.05 - talk.offsetHeight * 0.5 + (stop.lift ?? 0), 84, H - 90)}px,0)`;

      // It watches a moving hand, otherwise the thing it is showing.
      const watching = now - hand.t < 1400;
      const lx = watching ? clamp((hand.x - pos.x) / 320, -1, 1) : stop.look?.[0] ?? 0;
      const ly = watching ? clamp((hand.y - pos.y) / 320, -1, 1) : stop.look?.[1] ?? 0;
      const talking = talk.dataset.on === "true";
      const moving = Math.abs(pos.vx) > (stop.ride ? 60 : 130);
      let pose: Pose = stop.pose ?? "idle";
      if (hop < 0.96) pose = "jump";
      else if (!stop.ride && moving) pose = "run";
      else if (pose === "run" && !moving && Math.abs(stage.velocity) < 1.5) pose = "idle";
      else if (stop.key === "hello" && !talking) pose = "idle";
      else if (stop.key === "end" && !talking) pose = "dance";
      actor?.draw({ pose, dirX: stop.dir?.[0] ?? 0, dirY: stop.dir?.[1] ?? 0, vx: stop.key === "play" ? 200 : pos.vx, lookX: lx, lookY: ly, talking, now, dt });

      let n = 0;
      spots.forEach((s, i) => { if (s && s.getBoundingClientRect().top < H * 0.5) n = i; });
      let to = n + 1;
      while (to < spots.length && !spots[to]) to++;
      if (to >= spots.length) to = 0;
      if (to !== dir) { dir = to; setNext(to); }
    };
    const move = (e: PointerEvent) => { hand.x = e.clientX; hand.y = e.clientY; hand.t = performance.now(); };
    gsap.ticker.add(tick);
    addEventListener("resize", measure);
    addEventListener("pointermove", move, { passive: true });
    return () => {
      dead = true;
      gsap.ticker.remove(tick);
      removeEventListener("resize", measure);
      removeEventListener("pointermove", move);
      actor?.dispose();
    };
  }, [off]);

  if (off) return null;
  const hide = () => {
    try { sessionStorage.setItem(HIDE, "1"); } catch {}
    setOff(true);
  };
  return (
    <div ref={root} className="guide">
      <a ref={link} href={`#${NEXT[next][0]}`} className="guide-ball"><canvas ref={canvas} aria-hidden="true" /><span className="sr">{NEXT[next][1]}</span></a>
      <div className="guide-say" data-on="false"><p /><button type="button" onClick={hide} aria-label="Hide the guide">×</button></div>
    </div>
  );
}
