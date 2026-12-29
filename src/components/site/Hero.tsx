"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import { clamp, cutline, gsap, MOTION_OK, ScrollTrigger, stage, useGSAP } from "./motion";
import { usePair } from "./pair";
import Rich from "./Rich";

const UPRIGHT = "(max-width: 860px) and (orientation: portrait)";
/** How far the camera stands from the big screen and from the timeline in front of it, in the units of blender/room.py. */
const FAR = 18.4, NEAR = 12.9;

/**
 * The cutting room, filmed twice: once as it comes in and once as it goes out. The playhead divides the two, and a hand
 * can drag it. Scrolling walks the camera up to the big screen until it fills the view, then runs the playhead across it.
 */
export default function Hero({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const { a, b } = usePair(root, true);

  // The pictures come first; the two takes are fetched once the page has settled.
  useEffect(() => {
    const go = () => [a, b].forEach((v) => { if (v.current) v.current.preload = "auto"; });
    if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true });
    return () => removeEventListener("load", go);
  }, [a, b]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, pin = el.querySelector<HTMLElement>(".pin")!;
        const rooms = [...el.querySelectorAll<HTMLElement>(".room")], benches = [...el.querySelectorAll<HTMLElement>(".bench")];
        const range = el.querySelector<HTMLInputElement>(".hero-range")!, copy = el.querySelector<HTMLElement>(".hero-copy")!, words = [...el.querySelectorAll<HTMLElement>(".word")];
        const box = { W: 1, H: 1, cx: 0, cy: 0, zoom: 2, cap: 0 };
        /** Where the playhead is, where it wants to be, and where a hand has put it. */
        const head = { x: 50, to: 50, hand: 50, held: false, idle: 0 };
        let p = 0, seen = "";
        const measure = () => {
          rooms.concat(benches).forEach((r) => (r.style.transform = ""));
          const scr = el.querySelector<HTMLElement>(".screen-big")!.getBoundingClientRect(), v = pin.getBoundingClientRect();
          Object.assign(box, { W: v.width, H: v.height, cx: scr.left + scr.width / 2 - v.left, cy: scr.top + scr.height / 2 - v.top, cap: Math.max(0, scr.top - v.top - 30) }); // the playhead starts just above the big screen
          // Upright, the video covers the view. On a wide view it stands full height with the other screens beside it.
          box.zoom = v.width < v.height ? Math.max(v.width / scr.width, v.height / scr.height) * 1.01 : (v.height / scr.height) * 1.04;
          for (const n of rooms.concat(benches)) n.style.transformOrigin = `${scr.left + scr.width / 2 - n.getBoundingClientRect().left}px ${scr.top + scr.height / 2 - n.getBoundingClientRect().top}px`;
        };
        const lay = () => {
          // Walk in, then cut.
          const k = clamp(p / 0.42), e = k * k * (3 - 2 * k), walked = FAR * (1 - 1 / box.zoom) * e, z = FAR / (FAR - walked), near = NEAR - walked;
          const dy = (box.H / 2 - box.cy) * e;
          rooms.forEach((r) => (r.style.transform = `translate3d(0,${dy.toFixed(1)}px,0) scale(${z.toFixed(4)})`));
          const bz = near > 1.2 ? NEAR / near : 11;
          benches.forEach((r) => { r.style.transform = `translate3d(0,${dy.toFixed(1)}px,0) scale(${bz.toFixed(4)})`; r.style.opacity = String(clamp((near - 1.6) / 2.4)); });
          copy.style.opacity = String(clamp(1 - p * 11));
          copy.style.transform = `translate3d(0,${(-p * 260).toFixed(1)}px,0)`;
          copy.style.visibility = p > 0.095 ? "hidden" : "visible";
          const w = clamp((p - 0.38) / 0.1);
          words.forEach((n) => (n.style.opacity = String(w)));
          el.style.setProperty("--x", head.x.toFixed(2));
          el.style.setProperty("--cap", `${(box.cap * (1 - e)).toFixed(1)}px`);
          cutline.x = head.x;
          cutline.walk = e;
        };
        const tick = () => {
          if (!st.isActive && scrollY > st.end) return;
          p = st.progress;
          // With a hand on it or at rest it stays where it was put; scrolling takes over from there.
          const t = p < 0.06 ? head.hand : p < 0.4 ? head.hand + (100 - head.hand) * ((p - 0.06) / 0.34) ** 1.6 : p < 0.48 ? 100 : 100 - 100 * clamp((p - 0.48) / 0.44);
          head.to = t;
          head.x += (head.to - head.x) * (head.held ? 0.6 : 0.22);
          if (Math.abs(head.to - head.x) < 0.02) head.x = head.to;
          const id = `${p.toFixed(4)}|${head.x.toFixed(2)}`;
          if (id !== seen) { seen = id; lay(); }
        };
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onRefresh: () => { measure(); seen = ""; }, onToggle: (x) => void (stage.covered = x.isActive) });
        measure();

        const place = (x: number) => { head.hand = clamp(x, 2, 98); range.value = String(head.hand); };
        const grab = { id: -1, x: 0, from: 50, on: false };
        const down = (e: PointerEvent) => {
          if (p > 0.05 || e.button || (e.target as Element).closest("a,button")) return;
          Object.assign(grab, { id: e.pointerId, x: e.clientX, from: head.hand, on: false });
        };
        const move = (e: PointerEvent) => {
          if (e.pointerId !== grab.id) return;
          const dx = e.clientX - grab.x;
          if (!grab.on) {
            if (Math.abs(dx) < 6) return;
            grab.on = head.held = true;
            try { pin.setPointerCapture(e.pointerId); } catch {}
          }
          place(grab.from + (dx / box.W) * 100);
        };
        const up = (e: PointerEvent) => { if (e.pointerId === grab.id) { grab.id = -1; head.held = false; } };
        const slide = () => place(+range.value);
        pin.addEventListener("pointerdown", down);
        pin.addEventListener("pointermove", move);
        pin.addEventListener("pointerup", up);
        pin.addEventListener("pointercancel", up);
        range.addEventListener("input", slide);
        // Once, shortly after arrival, the playhead swings to show that it moves.
        const hint = gsap.timeline({ delay: 1.6 }).to(head, { hand: 68, duration: 0.7, ease: "power2.inOut" }).to(head, { hand: 38, duration: 1, ease: "power2.inOut" }).to(head, { hand: 50, duration: 0.8, ease: "power2.inOut" });
        const stop = () => hint.kill();
        pin.addEventListener("pointerdown", stop, { once: true });
        gsap.ticker.add(tick);
        return () => {
          hint.kill();
          gsap.ticker.remove(tick);
          st.kill();
          stage.covered = false;
          cutline.x = 50;
          pin.removeEventListener("pointerdown", stop);
          pin.removeEventListener("pointerdown", down);
          pin.removeEventListener("pointermove", move);
          pin.removeEventListener("pointerup", up);
          pin.removeEventListener("pointercancel", up);
          range.removeEventListener("input", slide);
          [...rooms, ...benches, copy, ...words].forEach((n) => n.removeAttribute("style"));
        };
      });
    },
    { scope: root },
  );

  const still = (v: "raw" | "fin", layer: "bg" | "fg", first = false) => (
    <picture>
      <source media={UPRIGHT} srcSet={`/hero/tall-${v}-${layer}.webp 1080w, /hero/tall-${v}-${layer}-2x.webp 1440w`} sizes="max(100vw, 50svh)" />
      <img src={`/hero/wide-${v}-${layer}.webp`} srcSet={`/hero/wide-${v}-${layer}.webp 1920w, /hero/wide-${v}-${layer}-2x.webp 2560w`} sizes="max(100vw, 178svh)" alt="" decoding="async" fetchPriority={first ? "high" : undefined} />
    </picture>
  );
  const take = (v: "raw" | "fin") => (
    <div className={`take take-${v}`} aria-hidden="true">
      <div className="set room">
        {still(v, "bg", v === "fin")}
        <div className="screen-big"><video ref={v === "raw" ? a : b} src={`/hero/${v === "raw" ? "before" : "after"}.mp4`} poster={`/hero/${v === "raw" ? "before" : "after"}.webp`} muted loop playsInline preload="none" tabIndex={-1} /></div>
      </div>
      <div className="set bench">{still(v, "fg")}</div>
      <p className="word">{v === "raw" ? "Raw" : "Finished"}</p>
    </div>
  );

  return (
    <>
      <section ref={root} id="top" data-scene="hero" className="hero" style={{ "--x": 50, "--cap": "calc(var(--top) - 30px)" } as CSSProperties}>
        <div className="pin">
          {take("raw")}
          {take("fin")}
          <span className="playline" aria-hidden="true"><svg viewBox="0 0 24 30"><path d="M2 0h20a2 2 0 0 1 2 2v15L12 30 0 17V2a2 2 0 0 1 2-2z" /></svg></span>
          <input className="hero-range" type="range" min="2" max="98" step="1" defaultValue="50" aria-label="Drag from the raw take to the finished edit" />
          <div className="hero-copy">
            <h1 aria-label={`${s.brand}. ${s.hero.statementLine1} ${s.hero.statementLine2}`}>{s.hero.statementLine1}<br />{s.hero.statementLine2}</h1>
            <p className="hero-sub">{s.hero.subtitle}</p>
            <div className="hero-cta">
              <a className="btn btn-lit" data-magnet="" href="#contact">Start a project</a>
              <a className="btn" data-magnet="" href="#work">See the work</a>
            </div>
          </div>
        </div>
      </section>
      <Intro text={s.intro.text} />
    </>
  );
}

/** The one paragraph that says what the work is, lit word by word as it is read. */
function Intro({ text }: { text: string }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo("[data-w]", { opacity: 0.16 }, { opacity: 1, stagger: 0.1, duration: 0.3, ease: "none", scrollTrigger: { trigger: root.current, start: "top 62%", end: "bottom 72%", scrub: true } });
      });
    },
    { scope: root },
  );
  return <section ref={root} data-scene="tunnel" className="intro-in" aria-label="What we do"><p className="intro"><Rich text={text} /></p></section>;
}
