"use client";
import { useEffect, useRef, useState } from "react";
import { makeFilmed, type Actor, type Pose } from "./guide-film";
import { clamp, cutline, gsap, reducedMotion, reels, scrollTo, ScrollTrigger, viewHeight, whenIdle } from "./motion";

const HIDE = "mv:guide-off";
const WAYS: [string, string][] = [["#work", "See the work"], ["#before-after", "Before & After"], ["#contact", "Start a project"]];

type Act = { label: string; run: () => void };
/** Where the guide should be right now: the point it stands at (its centre), its size, pose, what it looks at and says. */
type Stop = {
  x: number; y: number; s?: number; key: string; pose?: Pose; yaw?: number; /** Ground speed in px per second when it is not simply its own movement. */ pace?: number;
  say?: string; /** Keep the bubble up, with a button that takes the visitor there. */ act?: Act;
  look?: [number, number]; dir?: [number, number]; ride?: boolean; /** Hop to this stop even though it rides. */ leap?: boolean; side?: "left" | "right"; lift?: number;
};

/**
 * The robot director who shows visitors around, from the first screen to the last. It pushes the playhead
 * of the opening, wheels each reel onto the stage, runs the timeline in whichever direction the page moves, and points at what
 * matters everywhere else. Pressing it asks where to go. It is filmed in advance, so it asks almost nothing of the device.
 */
export default function Guide() {
  const root = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLCanvasElement>(null);
  const link = useRef<HTMLButtonElement>(null);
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
    const blocks = [".hero", ".intro-in", ".work", ".index", ".viewer", ".worlds", ".services", ".team", ".process", ".stand", ".about", ".about-below", ".contact", ".finale", ".foot"]
      .map((s) => [s, $(s)] as const).filter((b): b is readonly [string, HTMLElement] => !!b[1]);
    let actor: Actor | undefined, dead = false;
    // On set as soon as the page has settled.
    const enter = () => whenIdle(() => { try { if (!dead && film.current) actor = makeFilmed(film.current); } catch {} });
    if (document.readyState === "complete") enter(); else addEventListener("load", enter, { once: true });

    let W = innerWidth, H = viewHeight(), R = 75, small = W < 861;
    let tops: number[] = [];
    const measure = () => { W = innerWidth; H = viewHeight(); small = W < 861; R = body.offsetWidth / 2; tops = blocks.map(([, n]) => n.getBoundingClientRect().top + scrollY); };
    measure();

    const edge = () => W - R * (small ? 0.62 : 1.15);
    /** Centre height for feet standing on a given line. */
    const on = (floor: number, s = 1) => floor - R * 0.86 * s;
    /** Pixels per body unit, and how far its spine is from what its palms rest on. */
    const unit = (k = 1) => (R * k) / 1.3, arm = (k = 1) => unit(k) * 0.6 * Math.sin(1.35);
    /** Page movement: signed px per second, and which way it has settled (0 when still). */
    const page = { y: scrollY, v: 0, way: 0, still: 0, facing: 1, track: 0, slide: 0 };
    /** The playhead: signed px per second, and which side of it the guide pushes from (1 is the right). */
    const cut = { x: 50, v: 0, way: 1 };
    /** What is being presented, and since when: it introduces a video, then offers the next. */
    const show = { id: "", at: 0 };
    const held = (id: string, now: number) => {
      if (show.id !== id) { show.id = id; show.at = now; }
      return now - show.at;
    };

    const plan = (now: number): Stop | null => {
      if (reels.open >= 0 && !small) {
        // On the timeline of the open film: it pushes the playhead through the edit, if there is a floor's height of room above it.
        const line = box(".sc-strip"), head = box(".sc-head"), words = box(".sc-words"), k = 0.74, title = reels.titles[reels.open + 1];
        if (!line?.width || !head || !words || line.top - words.bottom < R * 1.5 * k) return null;
        const late = title && reels.played > 0.84, floor = { x: head.left + 1 - arm(k), y: on(line.top + 4, k), s: k, ride: true, leap: true, side: "right" as const, look: [0.9, 0.1] as [number, number], pose: "push" as const, yaw: 1.35, pace: reels.pace };
        return late ? { ...floor, key: `edit${reels.open}n`, say: `Next: ${title}` } : { ...floor, key: "edit", say: "The real timeline of this film. Drag it." };
      }
      let at = ".hero";
      for (let i = 0; i < blocks.length && tops[i] - scrollY <= H * 0.55; i++) at = blocks[i][0];
      /** Its place when nothing needs moving: the bottom right corner, clear of the reading column. */
      const size = small ? 0.8 : 0.9, dock = { x: small ? W - R * 0.5 : edge(), y: on(H - 8, size), s: size };
      switch (at) {
        case ".hero": {
          if (!cutline.up && cutline.walk < 0.05) return null; // the room has its entrance first
          // Behind the playhead, pushing it whichever way it goes: a hand drags it, or the page runs it across.
          const to = cut.way, k = small ? 1.04 : 0.95, x = (cutline.x / 100) * W, want = x + to * arm(k), at = clamp(want, R * 0.5, W - R * 0.5), on_ = Math.abs(want - at) < R * 0.14;
          const floor = cutline.floor || H - 12;
          return {
            x: at, y: on(floor, k), s: k, key: `cut${to}`, ride: true, leap: true, side: to > 0 ? "right" : "left", look: [-to * 0.9, on_ ? 0 : -0.2], pace: Math.min(1400, Math.abs(cut.v)),
            ...(on_ ? { pose: "push" as const, yaw: -to * 1.35 } : { pose: "point" as const, dir: [-to, 0.2] as [number, number] }),
            say: to > 0 && cutline.up && cutline.walk < 0.05 ? "Drag the line. Raw on the left, finished on the right." : undefined,
          };
        }
        case ".worlds": return { ...dock, y: Math.min(dock.y, on(box(".world-tabs")!.top - (small ? 2 : -6), size)), key: "worlds", pose: "point", dir: [-1, 0.22], look: [-0.8, -0.3] };
        case ".work": {
          const cur = reels.cur, total = reels.titles.length, at_ = Math.round(cur), f0 = reels.rect(at_);
          if (!total || !f0) return { ...dock, key: "ready", pose: "vibe", look: [-0.5, 0] };
          // It stands left of the stage, points at the reel in front, then fetches the next one and wheels it in.
          const near = at_, gap = cur - near, k = small ? 0.86 : 0.95;
          const coming = gap > 0.13 || gap < -0.1, i = coming ? Math.ceil(cur) : near, f = reels.rect(i) ?? f0;
          const floor = Math.min(H - R * 0.5, on(f.bottom + (small ? 8 : 12), k));
          const post = { s: k, ride: true, side: "right" as const, dir: [1, 0.25] as [number, number], look: [0.9, -0.2] as [number, number], pose: "point" as const };
          // Something to say comes first: it stays at the edge of the stage until that has been read.
          const wide = f0.width, base = Math.min(H - R * 0.5, on(f0.bottom + (small ? 8 : 12), k));
          const home = { ...post, x: (W - wide) / 2 - (small ? arm(k) - 4 : R * 0.5), y: base };
          const due = (id: string, ms: number) => !said.has(id) || (key === id && now - saidAt < ms);
          if (due("touch", 4400)) return { ...home, key: "touch", say: small ? "Swipe to turn them. Tap one for sound." : "Drag to turn them. Press one for sound." };
          if (reels.seen.size >= total && due("all", 12000)) return { ...home, key: "all", say: "That's all of them. Now see the raw takes.", act: { label: "Before & After", run: () => scrollTo("#before-after") } };
          if (coming) return { x: f.left - arm(k) + 4, y: floor, s: k, key: `fetch${i}`, ride: true, leap: true, pose: "push", yaw: 1.35, pace: Math.abs(reels.flow) * W * 0.2, look: [0.9, 0.1] };
          return { ...post, x: f.left - (small ? arm(k) - 4 : R * 0.5), y: floor, key: `show${i}` };
        }
        case ".index": {
          const left = reels.titles.map((_, i) => i).filter((i) => !reels.seen.has(i)), pile = box(".cans")!, lid = pile.top + pile.width * 0.13;
          const film = box(".print"), room = !film || !film.width || pile.left - film.right > R * 4.2;
          const say = left.length && room ? { say: `${left.length === 1 ? reels.titles[left[0]] : `${left.length} videos`} still to see.`, act: { label: "Show me", run: () => reels.go(left[0]) } } : {};
          // Upright there is only the top of the stack to stand on; beside it there is a floor.
          if (small) return lid > R * 2.1 && lid < H - 12 ? { x: pile.left + pile.width * 0.72, y: on(lid, 0.8), s: 0.8, key: "pile", ride: true, pose: "vibe", look: [-0.4, 0.5] } : null;
          const beside = { x: pile.left - R * 1.15, y: on(Math.min(H - 10, pile.bottom - pile.width * 0.02), 0.95), s: 0.95, side: "left" as const, dir: [1, 0.3] as [number, number], look: [0.8, -0.1] as [number, number] };
          return left.length && box(".index-more")!.bottom > 0 && pile.bottom < H * 1.25 ? { ...beside, key: "index", pose: "point", ...say } : { ...beside, key: "list", pose: "point" };
        }
        case ".viewer": {
          const m = box(".monitor")!, picks = [...document.querySelectorAll<HTMLElement>(".picker button")], i = picks.findIndex((q) => q.ariaPressed === "true");
          const base: Omit<Stop, "key"> = small
            ? document.querySelector(".takes") ? { ...dock, dir: [-0.6, -0.9], look: [-0.6, -0.6] } : { x: edge(), y: clamp(on(m.top, 0.85), H * 0.24, H * 0.8), s: 0.85, dir: [-0.7, -0.8], look: [-0.6, 0.7] }
            : { x: m.left - R * 0.72, y: clamp(on(m.bottom), H * 0.25, H - R), dir: [1, 0.25], look: [0.9, -0.2] };
          const ms = held(`pair${i}`, now), next = picks[i + 1];
          if (small && document.querySelector(".takes")) return { ...base, key: "watch", pose: "point" }; // the words under the picture need the room, and the line shows by itself that it moves
          if (!i && ms < 4200) return { ...base, key: "watch", pose: "point" }; // the first cut speaks for itself
          if (ms < 8500 || !picks.length) return { ...base, key: `pair${i}`, pose: "point", say: i > 0 ? `${i + 1} of ${picks.length}. ${picks[i].textContent}.` : "Your turn. Drag the line." };
          return next
            ? { ...base, key: `pair${i}n`, pose: "point", dir: small ? [-0.35, -0.95] : [-0.9, 0.35], look: small ? [0, 0.5] : [-0.8, -0.3], say: `Next: ${next.textContent}`, act: { label: "Show me", run: () => next.click() } }
            : { ...base, key: "pair-last", pose: "vibe", look: [0, 0.2] };
        }
        case ".process": {
          // The playhead is its lever: forward plays the timeline, back rewinds it.
          const r = box(".reel")!, to = page.facing, k = 0.85;
          return { x: W / 2 - to * arm(k), y: on(r.top + (small ? 0 : 6), k), s: k, pose: "push", yaw: to * 1.35, pace: Math.abs(page.slide), key: `play${to}`, ride: true, leap: true, side: "right", lift: small ? 64 : 0, look: [to * 0.9, 0.1] };
        }
        case ".services": return { ...dock, key: "services", pose: "point", dir: [-1, 0.22], look: [-0.9, -0.2] };
        case ".team": {
          const list = small ? box(".desk ol")! : null;
          return { ...dock, y: list && list.top < H ? Math.min(dock.y, on(list.top - 6, size)) : dock.y, key: "team", pose: "vibe", look: [-0.5, 0] };
        }
        case ".stand": return small ? null : { ...dock, key: "stand", pose: "wave", look: [-0.5, -0.4] };
        case ".finale": { const c = $(".finale-copy")!; return { ...dock, key: +c.style.opacity > 0.9 ? "end" : "name", pose: +c.style.opacity > 0.9 ? "wave" : "vibe", look: [-0.5, -0.4] }; }
        case ".foot": return { ...dock, key: "foot", pose: "wave", look: [-0.5, -0.2] };
        case ".contact": {
          // Once the brief is complete it shows where to send it, if there is room beside the button.
          const go = box(".brief-go")!, k = 0.5;
          if (!small && document.querySelector('.brief[data-ready="true"]') && go.top > 90 && go.bottom < H - 8) return { x: go.right + R * 0.75, y: on(go.bottom, k), s: k, key: "send", ride: true, leap: true, side: "right", pose: "point", dir: [-1, 0.15], look: [-0.8, 0], say: "Your message is written. Send it when you like." };
          return box(".contact h2")!.bottom > H * 0.22 ? { ...dock, key: "contact", pose: "wave", look: [-0.5, 0] } : { ...dock, key: "form", pose: "idle", look: [-0.5, 0] };
        }
        default: return { ...dock, key: at, pose: "idle", look: [-0.4, 0] };
      }
    };

    let restless = 0, looked = 0, aside = 0;
    /** How far up it has to move to stand clear of everything that can be read or pressed; 0 if nowhere is any better. */
    const clearOf = (stop: Stop) => {
      const s = stop.s ?? 1, x = clamp(stop.x, R * 0.5, W - R * 0.5), l = x - R * 0.4 * s, r = x + R * 0.4 * s, tall = R * 1.75 * s, foot = stop.y + R * 0.86 * s, taken: [number, number][] = [];
      const range = document.createRange();
      for (const n of document.querySelectorAll<HTMLElement>("main :is(h1,h2,h3,p,legend,textarea,a,button,label>span)")) {
        const b = n.getBoundingClientRect();
        if (b.bottom < 0 || b.top > H || b.right < l || b.left > r || !b.width) continue;
        if (!n.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
        if (n.matches("a,button,textarea,label>span") && !n.closest("p,.cans,.picker")) { taken.push([b.top, b.bottom]); continue; }
        range.selectNodeContents(n);
        for (const q of range.getClientRects()) if (q.width && q.right > l + 4 && q.left < r - 4) taken.push([q.top, q.bottom]);
      }
      const free = (up: number) => taken.every(([a, b]) => foot - up < a + 3 || foot - up - tall > b - 3);
      for (let up = 0; foot - up - tall > 60; up += 14) if (free(up)) return up;
      return 0;
    };
    const seenAt = performance.now();
    const pos = { x: W * 0.8, y: -200, vx: 0, vy: 0, s: 1 };
    const hand = { x: 0, y: 0, t: -1e9 };
    let key = "", hop = 1, high = 0, last = seenAt, quiet = 0, push = 0, act: Act | undefined, on_top = false, saidAt = 0, gone = true;
    const said = new Set<string>();
    const press = talk.querySelector<HTMLButtonElement>(".guide-act")!;
    let measured = "", sayW = 0, sayH = 0;
    let menu = false, menuY = 0;
    const ask = (open: boolean) => {
      menu = open;
      menuY = scrollY;
      talk.dataset.menu = String(open);
      measured = "-";
      body.ariaExpanded = String(open);
      if (open) { text.textContent = "Where to?"; talk.dataset.on = "true"; press.hidden = true; } else quiet = 0;
    };
    const speak = (stop: Stop, now: number, fresh: boolean) => {
      if (menu) { if (Math.abs(scrollY - menuY) > H * 0.4) ask(false); return; }
      if (stop.act && fresh) {
        text.textContent = stop.say!;
        press.textContent = stop.act.label;
        talk.dataset.on = "true";
        saidAt = now;
        quiet = Infinity;
        said.add(stop.key);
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
      if (document.hidden) return;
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
      cut.v += ((((cutline.x - cut.x) / 100) * W) / Math.max(dt, 0.008) - cut.v) * Math.min(1, dt * 12);
      cut.x = cutline.x;
      if (Math.abs(cut.v) > 60) cut.way = cut.v < 0 ? 1 : -1;
      const stop = actor ? plan(now) : null;
      // It stands over the page, so once the page rests it looks for a spot where it covers no words and no buttons.
      if (stop && !stop.ride) {
        if (Math.abs(page.v) > 40) restless = now;
        else if (now - restless > 220 && now - looked > 260) { looked = now; aside = clearOf(stop); }
        stop.y -= aside;
      } else aside = 0;
      el.dataset.on = String(!!stop);
      el.dataset.through = String(!!stop && small && /form|contact/.test(stop.key)); // never between a thumb and the form
      if (!stop) { talk.dataset.on = "false"; key = ""; gone = true; return; }
      const tx = clamp(stop.x, R * 0.5, W - R * 0.5), ty = stop.y;
      speak(stop, now, stop.key !== key);
      if (gone) { gone = false; Object.assign(pos, { x: tx, y: ty, vx: 0, vy: 0, s: stop.s ?? 1 }); hop = 0.35; high = 60; } // it arrives from above, where it is needed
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
      if (text.textContent !== measured) { measured = text.textContent!; sayW = talk.offsetWidth; sayH = talk.offsetHeight; } // measured only when the words change
      const tw = sayW;
      const bx = clamp(left ? pos.x - R * 0.34 * pos.s - tw : pos.x + R * 0.34 * pos.s, 10, W - tw - 10);
      talk.dataset.side = left ? "left" : "right";
      talk.dataset.below = String((stop.lift ?? 0) > 100);
      talk.style.transform = `translate3d(${bx}px,${clamp(pos.y - R * pos.s * 1.05 - sayH * 0.5 + (stop.lift ?? 0), 84, H - 90)}px,0)`;

      const u = unit(pos.s), moving = Math.abs(pos.vx) > (stop.ride ? 40 : 130);
      let pose: Pose = stop.pose ?? "idle", yaw = stop.yaw, pace = stop.pace ?? Math.abs(pos.vx);
      if (hop < 0.94) { pose = "jump"; yaw = clamp(pos.vx / 500, -0.8, 0.8); }
      else if (!stop.ride && moving) pose = "run";
      else if (pose === "run" && !moving) pose = "vibe";
      if (pose === "run") yaw = Math.sign(pos.vx) * 1.2;
      if (Math.abs(pace) < 12) pace = 0;
      push += (clamp(Math.abs(pace) / 420) - push) * Math.min(1, dt * 7);
      actor?.draw({ pose, yaw, dirX: stop.dir?.[0] ?? 0, dirY: stop.dir?.[1] ?? 0, speed: pace / u, dt });
    };
    const move = (e: PointerEvent) => { hand.x = e.clientX; hand.y = e.clientY; hand.t = performance.now(); };
    // Pressing the guide, or the button in its bubble, does what it is offering.
    const press_ = (e: Event) => {
      if (act && !menu) { act.run(); return; }
      if (e.currentTarget === body) ask(!menu);
    };
    const away = (e: Event) => { if (menu && (!el.contains(e.target as Node) || (e.target as Element).closest(".guide-ways a"))) ask(false); };
    document.addEventListener("click", away);
    ScrollTrigger.addEventListener("refresh", measure);
    const busy = (e: Event) => { if ((e.target as Element).closest?.(".monitor")) show.at = performance.now(); }; // still dragging: don't hurry them on
    body.addEventListener("click", press_);
    press.addEventListener("click", press_);
    document.addEventListener("input", busy);
    gsap.ticker.add(tick);
    addEventListener("resize", measure);
    addEventListener("pointermove", move, { passive: true });
    return () => {
      dead = true;
      removeEventListener("load", enter);
      document.removeEventListener("click", away);
      ScrollTrigger.removeEventListener("refresh", measure);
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
      <button ref={link} type="button" className="guide-ball" aria-label="Guide: where to?" aria-expanded="false"><canvas ref={film} aria-hidden="true" /></button>
      <div className="guide-say" data-on="false">
        <p />
        <button type="button" className="guide-act" hidden />
        <button type="button" className="guide-x" onClick={hide} aria-label="Hide the guide">×</button>
        <nav className="guide-ways" aria-label="Where to">{WAYS.map(([h, l]) => <a key={h} href={h}>{l}</a>)}</nav>
      </div>
    </div>
  );
}
