"use client";
import { useEffect, useRef, useState } from "react";
import type { Actor, Pose } from "./guide-scene";
import { clamp, gsap, reducedMotion, reels, scrollTo, stage } from "./motion";

const HIDE = "mv:guide-off";
const NEXT: [string, string][] = [["top", "Intro"], ["work", "Work"], ["before-after", "Before & After"], ["process", "Process"], ["services", "Services"], ["about", "About"], ["contact", "Contact"]];

type Act = { label: string; run: () => void };
/** Where the guide should be right now: the point it stands at (its centre), its size, pose, what it looks at and says. */
type Stop = {
  x: number; y: number; s?: number; key: string; pose?: Pose; yaw?: number; /** Ground speed in px per second when it is not simply its own movement. */ pace?: number;
  say?: string; /** Keep the bubble up, with a button that takes the visitor there. */ act?: Act;
  look?: [number, number]; dir?: [number, number]; ride?: boolean; /** Hop to this stop even though it rides. */ leap?: boolean; side?: "left" | "right"; lift?: number;
};

/**
 * The robot director who shows visitors around. It hauls each video towards the visitor and, when they
 * scroll back, turns round and shoves it away again; presents every video and offers the next one; pushes
 * the before/after blade and the playhead in whichever direction the page moves; sits on Ahmed's shoulder.
 * Pressing it takes the visitor to whatever comes next.
 */
export default function Guide() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  const [next, setNext] = useState({ to: 1, label: NEXT[1][1] });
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
    const frames = [...document.querySelectorAll<HTMLElement>(".plane .frame")];
    let actor: Actor | undefined, dead = false;
    void import("./guide-scene").then((m) => { if (!dead && canvas.current) actor = m.makeActor(canvas.current); }).catch(() => {}); // without WebGL a glowing dot stands in

    let W = innerWidth, H = innerHeight, R = 75, small = W < 861;
    const measure = () => { W = innerWidth; H = innerHeight; small = W < 861; R = body.offsetWidth / 2; };
    measure();

    const edge = () => W - R * (small ? 0.62 : 1.15);
    /** Centre height for feet standing on a given line. */
    const on = (floor: number, s = 1) => floor - R * 0.86 * s;
    /** Follow-the-bouncing-ball: stand on the word being lit. */
    const word = (words: NodeListOf<HTMLElement>, i: number, key: string): Stop | null => {
      const w = words[Math.min(words.length - 1, i)]?.getBoundingClientRect();
      return w ? { x: w.left + w.width / 2, y: on(w.top + w.height * 0.16, 0.4), s: 0.4, key: `${key}${i}`, look: [0, 0.7], pose: "vibe" } : null;
    };
    const litWord = (sel: string, key: string) => {
      const scope = $(sel);
      if (!scope) return null;
      const words = scope.querySelectorAll<HTMLElement>("[data-w]");
      let i = -1;
      words.forEach((w) => { if (parseFloat(w.style.opacity || "0") > 0.5) i++; });
      return i < 0 || i >= words.length - 1 ? null : word(words, i, key);
    };

    /** Pixels per body unit, and how far its spine is from what its palms rest on. */
    const unit = (k = 1) => (R * k) / 1.3, arm = (k = 1) => unit(k) * 0.6 * Math.sin(1.35);
    /** Page movement: signed px per second, and which way it has settled (0 when still). */
    const page = { y: scrollY, v: 0, way: 0, still: 0, facing: 1, track: 0, slide: 0 };
    /** What is being presented, and since when: it introduces a video, then offers the next. */
    const show = { id: "", at: 0 };
    const held = (id: string, now: number) => {
      if (show.id !== id) { show.id = id; show.at = now; }
      return now - show.at;
    };

    const plan = (now: number): Stop => {
      const v = Math.abs(page.v), n = reels.titles.length;
      if (reels.open >= 0 && !small) {
        // Beside the open player
        const m = box(".screen")!, title = reels.titles[reels.open + 1], ms = held(`open${reels.open}`, now);
        const base = { x: Math.min(edge(), m.right + R * 0.85), y: on(m.bottom), side: "right" as const };
        if (title && (reels.played > 0.86 || (ms > 7000 && ms < 13000))) return { ...base, key: `open${reels.open}n`, pose: "point", dir: [0.5, 0.85], look: [0.5, -0.9], say: `Next: ${title}` };
        return ms < 3800 ? { ...base, key: `open${reels.open}`, pose: "point", dir: [-1, 0.25], look: [-0.9, -0.3] } : { ...base, key: `open${reels.open}v`, pose: "vibe", look: [-0.7, -0.2] };
      }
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
          if (p < 0.03) return { x: edge(), y: H * (small ? 0.665 : 0.735), s: small ? 0.85 : 1, pose: "wave", key: "hello", say: small ? "Hi. Swipe up and follow me." : "Hi. Scroll and follow me.", look: [-0.5, 0.1] };
          if (p < 0.31) return { x: W * (0.1 + 0.8 * clamp((p - 0.03) / 0.26)), y: on(H / 2), key: "line", ride: true, pose: "surf", yaw: page.facing * 0.9, look: [page.facing * 0.7, 0] };
          if (p < 0.76) {
            const words = b && document.querySelectorAll<HTMLElement>(".aperture [data-w]");
            const w = word(words, Math.max(0, Math.floor((stage.hero - 0.32) / 0.012)), "cut");
            if (w) return w;
          }
          return { x: W * 0.5, y: H * 0.78, key: "drop", look: [0, -0.6], pose: "vibe" };
        }
        case ".work": {
          const cur = reels.cur, size = small ? 0.86 : 1;
          if (n && frames.length && cur > -0.5) {
            const ahead = Math.ceil(cur - 0.12);
            const i = clamp(page.way && ahead - cur < 0.75 ? ahead : Math.round(cur), 0, n - 1);
            const f = frames[i].getBoundingClientRect(), k = clamp(f.width / frames[i].offsetWidth, 0.4, 1.12) * size;
            if (page.way && Math.abs(i - cur) > 0.04) {
              // It hauls the frame out of the dark, or shoves it back in, walking and shrinking with it.
              const back = page.way < 0;
              return { x: Math.min(W - R * 0.45, f.right - f.width * (small ? 0.14 : 0.04)), y: Math.min(H - R * 0.5, on(f.bottom + 6, k)), s: k, key: `haul${i}`, ride: true, pose: back ? "push" : "pull", yaw: back ? -2.55 : -2.3, pace: (back ? 1 : -1) * Math.min(v, 1500) * 0.16, look: [-0.8, 0] };
            }
            const stand = { x: Math.min(small ? W - R * 0.56 : edge(), f.right + R * 0.62), y: Math.min(H - R * 0.9, on(f.bottom, size)), s: size, side: "right" as const, lift: small ? R * 1.64 + 34 : 0 };
            const ms = held(`reel${i}`, now);
            if (ms < 4600) return { ...stand, key: `reel${i}`, pose: "point", dir: [-1, 0.22], look: [-0.9, -0.3], say: `${i + 1} of ${n}. ${small ? "Tap" : "Press"} it to hear the sound.` };
            const next = reels.titles[i + 1];
            return next
              ? { ...stand, key: `next${i}`, pose: "point", dir: [-0.35, -0.95], look: [-0.15, 0.55], say: `Next: ${next}`, act: { label: "Next video", run: () => reels.go(i + 1) } }
              : { ...stand, key: "next-last", pose: "point", dir: [-0.35, -0.95], look: [-0.15, 0.55], say: "That's all of them. Now see the raw takes.", act: { label: "Before & After", run: () => scrollTo("#before-after") } };
          }
          return { x: small ? edge() : W * 0.86, y: H * (small ? 0.26 : 0.3), pose: "point", dir: [-0.9, -0.45], key: "ring", say: p < 0.4 ? "Real frames from real edits." : undefined, look: [-0.7, 0.5] };
        }
        case ".ribbons": {
          const left = reels.titles.map((_, i) => i).filter((i) => !reels.seen.has(i));
          return {
            x: W * clamp(0.9 - (H * 0.55 - b.top) / b.height * 0.9, 0.08, 0.92), y: b.top + b.height * 0.16, key: "ribbon", ride: true, pose: "run",
            ...(left.length > 0 && { say: `You missed ${left.length === 1 ? reels.titles[left[0]] : `${left.length} videos`}.`, act: { label: "Take me back", run: () => reels.go(left[0]) } }),
          };
        }
        case ".thecut": {
          // Always behind the blade, pushing it the way the page moves. Scroll back and it hops over to push back.
          const x = (parseFloat($(".thecut")!.style.getPropertyValue("--x") || "50") / 100) * W, to = page.facing;
          const want = x + to * arm(), at = clamp(want, R * 0.5, W - R * 0.5), on_ = Math.abs(want - at) < R * 0.12;
          return {
            x: at, y: on(H - 10), key: `blade${to}`, ride: true, leap: true, side: to > 0 ? "right" : "left", look: [-to * 0.9, on_ ? 0 : -0.2],
            ...(on_ ? { pose: "push" as const, yaw: -to * 1.35 } : { pose: "point" as const, dir: [-to, 0.2] as [number, number] }),
            say: to > 0 ? "Raw take on the left, finished edit on the right." : "Rewinding. Pushing it back.",
          };
        }
        case ".viewer": {
          const m = box(".monitor")!, picks = [...document.querySelectorAll<HTMLElement>(".picker button")], i = picks.findIndex((q) => q.ariaPressed === "true");
          const base: Omit<Stop, "key"> = small
            ? { x: edge(), y: clamp(on(m.top, 0.85), H * 0.24, H * 0.8), s: 0.85, dir: [-0.7, -0.8], look: [-0.6, 0.7] }
            : { x: m.left - R * 0.72, y: clamp(on(m.bottom), H * 0.25, H - R), dir: [1, 0.25], look: [0.9, -0.2] };
          const ms = held(`pair${i}`, now), next = picks[i + 1];
          if (ms < 7000 || !picks.length) return { ...base, key: `pair${i}`, pose: "point", say: i > 0 ? `${i + 1} of ${picks.length}. ${picks[i].textContent}.` : "Your turn. Drag the line." };
          return next
            ? { ...base, key: `pair${i}n`, pose: "point", dir: small ? [-0.35, -0.95] : [-0.9, 0.35], look: small ? [0, 0.5] : [-0.8, -0.3], say: `Next: ${next.textContent}`, act: { label: "Show me", run: () => next.click() } }
            : { ...base, key: "pair-last", pose: "vibe", look: [0, 0.2] };
        }
        case ".process": {
          // The playhead is its lever: forward plays the timeline, back rewinds it.
          const r = box(".reel")!, to = page.facing, k = 0.85;
          return { x: W / 2 - to * arm(k), y: on(r.top + (small ? 0 : 6), k), s: k, pose: "push", yaw: to * 1.35, pace: Math.abs(page.slide), key: `play${to}`, say: to > 0 ? "This is how a piece gets made." : undefined, ride: true, leap: true, side: "right", lift: small ? 64 : 0, look: [to * 0.9, 0.1] };
        }
        case ".services": {
          let best: DOMRect | null = null, top = -1, n = 0;
          document.querySelectorAll<HTMLElement>(".svc").forEach((r, i) => {
            const k = parseFloat(r.style.getPropertyValue("--k") || "0");
            if (k > top) { top = k; best = r.getBoundingClientRect(); n = i; }
          });
          const r = best as DOMRect | null;
          return { x: small ? edge() : W * 0.61, y: r && top > 0 ? clamp(r.top + r.height * (small ? 0.24 : 0.5), H * 0.16, H * 0.88) : H * 0.4, s: small ? 0.5 : 0.85, pose: "point", dir: small ? [-1, 0.1] : [-1, 0.1], key: `svc${n}`, look: [-0.9, 0] };
        }
        case ".stand": {
          const m = box(".stand-man")!; // on the shoulder
          return { x: m.left + m.width * 0.77, y: m.top + m.height * 0.29 + R * 0.1, s: 0.82, pose: "sit", key: "shoulder", say: "Meet Ahmed. He made all of this.", look: [-0.8, -0.35], side: "right", lift: small ? 130 : 150 };
        }
        case ".about": case ".about-below":
          return litWord(".lead", "lead") ?? { x: edge(), y: H * 0.76, key: "read", look: [-0.7, -0.2] };
        default: {
          const card = box(".lines a")!;
          if (card.top < H * 0.86) return { x: card.left + card.width * (small ? 0.84 : 0.82), y: on(card.top + 4, small ? 0.68 : 0.8), s: small ? 0.68 : 0.8, pose: "point", dir: [-0.45, -0.9], key: "end", say: "Send Ahmed a message here.", look: [-0.5, 0.8] };
          return litWord(".contact h2", "call") ?? { x: edge(), y: H * 0.7, key: "wait", look: [-0.4, 0.6] };
        }
      }
    };

    const seenAt = performance.now();
    const enter = document.documentElement.dataset.seen ? 900 : 2300;
    const pos = { x: W * 0.8, y: -200, vx: 0, vy: 0, s: 1 };
    const hand = { x: 0, y: 0, t: -1e9 };
    let key = "", hop = 1, high = 0, last = seenAt, quiet = 0, dir = "", push = 0, was = 0, act: Act | undefined, on_top = false, saidAt = 0;
    const said = new Set<string>();
    const press = talk.querySelector<HTMLButtonElement>(".guide-act")!;
    const speak = (stop: Stop, now: number, fresh: boolean) => {
      if (stop.act && fresh) {
        text.textContent = stop.say!;
        press.textContent = stop.act.label;
        talk.dataset.on = "true";
        saidAt = now;
        quiet = Infinity;
      } else if (fresh && stop.say && !said.has(stop.key)) {
        said.add(stop.key);
        text.textContent = stop.say;
        talk.dataset.on = "true";
        saidAt = now;
        quiet = now + 4400;
      } else if (fresh || now > quiet) talk.dataset.on = "false";
      press.hidden = !stop.act;
      act = stop.act;
    };
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      if (document.hidden || now - seenAt < enter) return;
      el.dataset.on = "true";
      // The player is a modal dialog, so the guide has to join the top layer to stand beside it.
      const top = reels.open >= 0 && !small;
      if (top !== on_top && "popover" in el) {
        on_top = top;
        if (top) { el.popover = "manual"; el.showPopover(); } else { el.hidePopover(); el.popover = null; }
      }
      page.v += ((scrollY - page.y) / Math.max(dt, 0.008) - page.v) * Math.min(1, dt * 14);
      page.y = scrollY;
      if (Math.abs(page.v) > 110) { page.way = page.facing = Math.sign(page.v); page.still = now; } else if (now - page.still > 220) page.way = 0;
      const track = box(".track")?.left ?? 0;
      page.slide += ((track - page.track) / Math.max(dt, 0.008) - page.slide) * Math.min(1, dt * 14);
      page.track = track;
      const stop = plan(now);
      const tx = clamp(stop.x, R * 0.5, W - R * 0.5), ty = stop.y;
      speak(stop, now, stop.key !== key);
      if (stop.key !== key) {
        const far = Math.hypot(tx - pos.x, ty - pos.y);
        if (key && (!stop.ride || stop.leap) && far > 14) { hop = 0; high = Math.min(170, 22 + far * 0.3); }
        key = stop.key;
      }
      // A soft spring carries it; hops add the arc on top.
      const k = stop.ride ? 420 : 120, c = stop.ride ? 38 : 16;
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
      const bx = clamp(left ? pos.x - R * 0.34 * pos.s - tw : pos.x + R * 0.34 * pos.s, 10, W - tw - 10);
      talk.dataset.side = left ? "left" : "right";
      talk.dataset.below = String((stop.lift ?? 0) > 100);
      talk.style.transform = `translate3d(${bx}px,${clamp(pos.y - R * pos.s * 1.05 - talk.offsetHeight * 0.5 + (stop.lift ?? 0), 84, H - 90)}px,0)`;

      // It watches a moving hand, otherwise the thing it is showing.
      const watching = now - hand.t < 1400;
      const lx = watching ? clamp((hand.x - pos.x) / 320, -1, 1) : stop.look?.[0] ?? 0;
      const ly = watching ? clamp((hand.y - pos.y) / 320, -1, 1) : stop.look?.[1] ?? 0;
      const talking = talk.dataset.on === "true" && now < Math.min(quiet, saidAt + 2600);
      const u = unit(pos.s), moving = Math.abs(pos.vx) > (stop.ride ? 40 : 130);
      let pose: Pose = stop.pose ?? "idle", yaw = stop.yaw, pace = stop.pace ?? Math.abs(pos.vx);
      if (hop < 0.94) { pose = "jump"; yaw = clamp(pos.vx / 500, -0.8, 0.8); }
      else if (!stop.ride && moving) pose = "run";
      else if (pose === "run" && !moving) pose = "vibe";
      else if (stop.key === "hello" && !talking) pose = "idle";
      else if (stop.key === "end" && !talking) pose = "vibe";
      if (pose === "run") yaw = Math.sign(pos.vx) * 1.2;
      if (Math.abs(pace) < 12) pace = 0;
      push += (clamp(Math.abs(pace) / 420) - push) * Math.min(1, dt * 7);
      const accel = clamp((pos.vx - was) / Math.max(dt, 0.008) / 6000, -1, 1);
      was = pos.vx;
      actor?.draw({ pose, yaw, dirX: stop.dir?.[0] ?? 0, dirY: stop.dir?.[1] ?? 0, speed: pace / u, effort: push, air: Math.sin(hop * Math.PI), sway: accel, lookX: lx, lookY: ly, talking, now, dt });

      let n = 0;
      spots.forEach((s, i) => { if (s && s.getBoundingClientRect().top < H * 0.5) n = i; });
      let to = n + 1;
      while (to < spots.length && !spots[to]) to++;
      if (to >= spots.length) to = 0;
      const label = act?.label ?? NEXT[to][1];
      if (label !== dir) { dir = label; setNext({ to, label }); }
    };
    const move = (e: PointerEvent) => { hand.x = e.clientX; hand.y = e.clientY; hand.t = performance.now(); };
    // Pressing the guide, or the button in its bubble, does what it is offering.
    const press_ = (e: Event) => {
      if (!act) return;
      e.preventDefault();
      act.run();
    };
    const busy = (e: Event) => { if ((e.target as Element).closest?.(".monitor")) show.at = performance.now(); }; // still dragging: don't hurry them on
    body.addEventListener("click", press_);
    press.addEventListener("click", press_);
    document.addEventListener("input", busy);
    gsap.ticker.add(tick);
    addEventListener("resize", measure);
    addEventListener("pointermove", move, { passive: true });
    return () => {
      dead = true;
      gsap.ticker.remove(tick);
      removeEventListener("resize", measure);
      removeEventListener("pointermove", move);
      body.removeEventListener("click", press_);
      press.removeEventListener("click", press_);
      document.removeEventListener("input", busy);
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
      <a ref={link} href={`#${NEXT[next.to][0]}`} className="guide-ball"><canvas ref={canvas} aria-hidden="true" /><span className="sr">{next.label}</span></a>
      <div className="guide-say" data-on="false"><p /><button type="button" className="guide-act" hidden /><button type="button" className="guide-x" onClick={hide} aria-label="Hide the guide">×</button></div>
    </div>
  );
}
