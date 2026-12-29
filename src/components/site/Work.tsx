"use client";
import { useEffect, useRef, useState } from "react";
import { lightCopy, parseVideo } from "@/lib/media";
import type { Project } from "@/lib/types";
import { FRAMES } from "@/lib/defaults";
import { clamp, gsap, isPhone, MOTION_OK, reels, scroller, scrollTo, ScrollTrigger, useGSAP, whenIdle } from "./motion";
import Player, { playable } from "./Player";
import type { Space } from "./space";

/** Turn of the ring that brings card `i` to the front, measured the short way round. */
const wrap = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;

/**
 * A ring of screens in the dark. It turns by itself, always to the right: each reel is carried to the front, holds there
 * while it plays, and moves on as the next one arrives from the left. A hand can drag it, and scrolling nudges it along.
 * Opening a reel plays it with sound.
 */
export default function Work({ projects }: { projects: Project[] }) {
  const root = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const total = projects.length;
  const list = projects.filter(playable);
  // Few projects go round twice, so the ring is always full.
  const ringOf = Array.from({ length: total ? Math.ceil(8 / total) : 0 }, () => projects).flat();
  const at = open ? list.indexOf(open) : -1;
  const titles = projects.map((p) => p.title).join("\n");
  useEffect(() => void (reels.titles = titles.split("\n")), [titles]);
  useEffect(() => {
    reels.open = open ? projects.indexOf(open) : -1;
    reels.played = 0;
    if (reels.open >= 0) mark(reels.open);
  }, [open, projects]);
  /** Remember what has been watched, and fill its segment. */
  const mark = (i: number) => {
    reels.seen.add(i);
    root.current?.querySelectorAll<HTMLElement>(".rail button")[i]?.setAttribute("data-seen", "true");
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!;
        const head = el.querySelector<HTMLElement>(".work-head")!;
        const pin = el.querySelector<HTMLElement>(".pin")!;
        const planes = [...el.querySelectorAll<HTMLElement>(".plane")], n = planes.length;
        const shades = planes.map((pl) => pl.querySelector<HTMLElement>(".shade")!);
        const caps = [...el.querySelectorAll<HTMLElement>(".work-cap")];
        const clips = planes.map((pl) => pl.querySelector("video"));
        const rail = el.querySelector<HTMLElement>(".rail")!;
        const bars = [...rail.querySelectorAll<HTMLElement>("button")];
        const phone = isPhone();
        const times = clips.map((v, i) => () => { if (i === lead) bars[i % total].style.setProperty("--t", String((v!.currentTime / (v!.duration || 1)).toFixed(3))); });
        clips.forEach((v, i) => v?.addEventListener("timeupdate", times[i]));
        let lead = -1, dwell: ReturnType<typeof setTimeout>;
        const run = (i: number, on: boolean) => {
          const v = clips[i];
          if (!v || on === !v.paused) return;
          if (on) { v.muted = true; v.play().catch(() => {}); } else v.pause();
        };
        /* The ring: where it stands, a push it is still carrying, and a place it was told to go. */
        const ring = { cur: -0.62, w: 0, to: null as number | null, held: false, wait: false, live: false, g: 0 };
        const size = { W: 0, H: 0, h: 0 };
        const measure = () => { size.W = pin.clientWidth; size.H = pin.clientHeight; size.h = planes[0].firstElementChild!.clientHeight; };
        /** Screens scrolled since the scene was pinned. */
        const into = () => clamp((scrollY - st.start) / innerHeight, -1, 99);
        const lay = () => {
          const { W, H, h } = size, g = ring.g, away = (1 - g) ** 2;
          const Rx = phone ? W * 1.12 : Math.min(W * 0.58, h * 1.75), Rz = phone ? W * 1.05 : Rx * 0.9, up = phone ? H * 0.13 : H * 0.12;
          planes.forEach((pl, i) => {
            const d = wrap(i - ring.cur, n), a = (d / n) * Math.PI * 2 + away * 2.4, s = Math.sin(a), c = Math.cos(a);
            const z = (c - 1) * Rz - away * 1500, o = clamp(g * 3 - (Math.abs(d) / n) * 1.4);
            pl.style.transform = `translate3d(${(-s * Rx * (1 + away)).toFixed(1)}px,${((c - 1) * up * 0.5).toFixed(1)}px,${z.toFixed(1)}px) rotateY(${(-s * 56).toFixed(2)}deg)`;
            pl.style.opacity = o.toFixed(3);
            pl.style.visibility = o < 0.01 ? "hidden" : "visible";
            pl.style.zIndex = String(100 + Math.round(c * 50));
            shades[i].style.opacity = (Math.min(0.88, (1 - c) * 1.15)).toFixed(3);
            const front = ring.live && Math.abs(d) < 0.5;
            if ((pl.dataset.front === "true") !== front) pl.dataset.front = String(front);
            // The one in front plays; on a wide screen its neighbours do too. The next is fetched before its turn.
            const v = clips[i];
            if (v && ring.live && d > -0.5 && d < 1.2 && v.preload === "none") v.preload = "auto";
            run(i, ring.live && reels.open < 0 && Math.abs(d) < (phone ? 0.55 : 1.3));
          });
          const now = ring.live ? ((Math.round(ring.cur) % n) + n) % n : -1;
          if (now !== lead) {
            lead = now;
            bars.forEach((b, i) => { b.dataset.on = String(now >= 0 && i === now % total); b.style.removeProperty("--t"); });
            clearTimeout(dwell);
            if (now >= 0) dwell = setTimeout(() => mark(now % total), 2500);
          }
          const off = ring.cur - Math.round(ring.cur);
          caps.forEach((cap, i) => {
            const on = now >= 0 && i === now % total;
            cap.style.opacity = on ? clamp(1.5 - Math.abs(off) * 3.6).toFixed(3) : "0";
            if (on) cap.style.transform = `translate3d(${(off * 90).toFixed(1)}px,0,0)`;
          });
          rail.style.opacity = String(clamp(g * 3 - 2));
          rail.style.visibility = ring.live ? "visible" : "hidden";
        };
        const title = (s: number) => {
          const k = clamp(s / 0.7, -1, 1);
          head.style.transform = `translate3d(0,0,${k > 0 ? k * 1100 : k * 260}px)`;
          head.style.setProperty("--o", String(clamp(1 - (k - 0.25) * 2)));
          head.style.visibility = k >= 0.8 ? "hidden" : "visible";
        };
        let wasY = scrollY, last = performance.now();
        const turn = () => {
          const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000), dy = scrollY - wasY;
          last = now;
          wasY = scrollY;
          if (!near || document.hidden) return;
          const s = into();
          title(s);
          const g = clamp((s - 0.45) / 0.6);
          if (Math.abs(g - ring.g) > 0.0004) ring.g += (g - ring.g) * Math.min(1, dt * 9); else ring.g = g;
          const live = ring.g > 0.55 && s < 90;
          ring.live = live;
          const was = ring.cur;
          if (live && !ring.held) {
            const f = Math.sin(Math.PI * ring.cur) ** 2;
            if (ring.to !== null) {
              ring.cur += (ring.to - ring.cur) * Math.min(1, dt * 4.2);
              if (Math.abs(ring.to - ring.cur) < 0.012) ring.to = null;
            } else {
              ring.w *= Math.exp(-dt * 3.2);
              // Slow while a reel is in front, quick between two: about four and a half seconds each.
              const auto = reels.open >= 0 || ring.wait ? 0 : 0.64 * (0.07 + 1.6 * f);
              ring.cur += (auto + ring.w) * dt + clamp(dy / innerHeight, -0.2, 0.2) * 0.45;
            }
          }
          reels.cur = live ? ring.cur : -9;
          reels.flow = (ring.cur - was) / Math.max(dt, 0.008);
          if (ring.g > 0 || g > 0) lay();
        };
        // A hand on the ring: sideways turns it, up and down still scrolls the page.
        const grip = { id: -1, x: 0, at: 0, moved: 0, vx: 0, t: 0 };
        const down = (e: PointerEvent) => {
          grip.moved = 0;
          if (!ring.live || e.button || (e.target as Element).closest(".rail")) return;
          Object.assign(grip, { id: e.pointerId, x: e.clientX, at: ring.cur, moved: 0, vx: 0, t: performance.now() });
        };
        const drag = (e: PointerEvent) => {
          if (e.pointerId !== grip.id) return;
          const dx = e.clientX - grip.x, k = 1 / (size.h * 0.62);
          grip.moved = Math.max(grip.moved, Math.abs(dx));
          if (grip.moved < 8) return;
          if (!ring.held) { ring.held = true; ring.to = null; try { pin.setPointerCapture(e.pointerId); } catch {} }
          const t = performance.now(), next = grip.at + dx * k;
          grip.vx += ((next - ring.cur) / Math.max(0.008, (t - grip.t) / 1000) - grip.vx) * 0.4;
          grip.t = t;
          ring.cur = next;
        };
        const drop = (e: PointerEvent) => {
          if (e.pointerId !== grip.id) return;
          grip.id = -1;
          if (!ring.held) return;
          ring.held = false;
          ring.w = 0;
          ring.to = Math.round(ring.cur + clamp(grip.vx * 0.22, -1.4, 1.4));
        };
        const click = (e: MouseEvent) => { if (grip.moved > 8) { e.preventDefault(); e.stopPropagation(); grip.moved = 0; } };
        // A mouse resting on the front reel, or the keyboard being on it, holds the ring still.
        const over = (e: PointerEvent) => { if (e.pointerType === "mouse") ring.wait = !!(e.target as Element).closest?.('.plane[data-front="true"] .frame'); };
        const leave = () => { ring.wait = false; };
        pin.addEventListener("pointerdown", down);
        pin.addEventListener("pointermove", drag);
        pin.addEventListener("pointerup", drop);
        pin.addEventListener("pointercancel", drop);
        pin.addEventListener("click", click, true);
        pin.addEventListener("pointerover", over);
        pin.addEventListener("pointerleave", leave);
        pin.addEventListener("dragstart", (e) => e.preventDefault());
        // The room behind the films: prints fly in around the title, the camera passes through them, tools keep falling at the back.
        const look = { x: 0, y: 0, tx: 0, ty: 0 };
        let space: Space | null = null, gone = false, near = false, arrive = 0, cur3 = -2;
        // Built two screens before it is needed, so arriving here costs nothing.
        let asked = isPhone(); // there the prints are plain images, moved by the compositor
        const build = () => {
          if (asked) return;
          asked = true;
          void import("./space").then((m) => whenIdle(() => {
            if (gone) return;
            try {
              const s = m.getSpace();
              if (!near) s.work(pin, { arrive: 0.02, dive: 0, cur: -2, px: 0, py: 0 }, performance.now());
              space = s;
            } catch {} // no WebGL: the title and the films stand on their own
          })).catch(() => {});
        };
        const fetch3 = ScrollTrigger.create({ trigger: el, start: "top 320%", once: true, onEnter: build });
        const seen3 = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { near = x.isActive; } });
        const aim = (e: PointerEvent) => { look.tx = (e.clientX / innerWidth) * 2 - 1; look.ty = (e.clientY / innerHeight) * 2 - 1; };
        const tick = () => {
          turn();
          if (!near || !space || reels.open >= 0) return;
          const c = -1.75 + clamp(into(), 0, 1.15) * 1.7 + (ring.live ? (ring.cur + 0.62) * 0.25 : 0), rise = clamp(1 - el.getBoundingClientRect().top / innerHeight);
          cur3 += (c - cur3) * 0.2;
          arrive += (rise * 0.5 + clamp((cur3 + 1.75) / 0.42) * 0.55 - arrive) * 0.12;
          look.x += (look.tx - look.x) * 0.05;
          look.y += (look.ty - look.y) * 0.05;
          space.work(pin, { arrive, dive: clamp((cur3 + 1) / 0.72), cur: cur3, px: look.x, py: look.y }, performance.now());
        };
        if (asked) {
          const prints = [...head.querySelectorAll<HTMLElement>(".print-fly")];
          const come = gsap.timeline({ defaults: { ease: "power3.out", duration: 1 }, scrollTrigger: { trigger: el, start: "top 80%", end: "top -12%", scrub: 0.4 } });
          prints.forEach((m, i) => come.fromTo(m, { xPercent: [-260, 260, 0][i % 3], yPercent: i % 3 === 2 ? -260 : 0, rotationY: [-80, 80, 0][i % 3], rotationX: i % 3 === 2 ? 70 : 0, transformPerspective: 900 }, { xPercent: 0, yPercent: 0, rotationY: [14, -14, 0][i % 3], rotationX: 0 }, i * 0.09));
        }
        gsap.ticker.add(tick);
        addEventListener("pointermove", aim, { passive: true });
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onRefresh: () => { measure(); lay(); } });
        measure();
        title(into());
        lay();
        /** Bring a project to the front, the short way round. */
        const bring = (i: number) => {
          const at = ring.cur, card = ((i % total) + total) % total;
          let best = Infinity;
          for (let k = Math.floor(at) - n; k <= at + n; k++) if (((k % total) + total) % total === card && Math.abs(k - at) < Math.abs(best - at) - 0.01) best = k;
          ring.to = best;
          ring.w = 0;
        };
        reels.go = (i) => {
          const y = st.start + innerHeight * 1.2;
          if (scrollY < y - innerHeight * 0.12 || scrollY > st.end) scrollTo(y);
          bring(i);
        };
        // Tabbing to a frame turns the ring to it, and holds it there.
        const focus = (e: FocusEvent) => {
          const i = planes.indexOf((e.target as HTMLElement).closest(".plane") as HTMLElement);
          if (i < 0 || !(e.target as HTMLElement).matches(":focus-visible")) return;
          reels.go(i);
          ring.wait = true;
        };
        const blur = () => { ring.wait = false; };
        el.addEventListener("focusin", focus);
        el.addEventListener("focusout", blur);
        return () => {
          el.removeEventListener("focusin", focus);
          el.removeEventListener("focusout", blur);
          pin.removeEventListener("pointerdown", down);
          pin.removeEventListener("pointermove", drag);
          pin.removeEventListener("pointerup", drop);
          pin.removeEventListener("pointercancel", drop);
          pin.removeEventListener("click", click, true);
          pin.removeEventListener("pointerover", over);
          pin.removeEventListener("pointerleave", leave);
          clearTimeout(dwell);
          clips.forEach((v, i) => v?.removeEventListener("timeupdate", times[i]));
          reels.cur = -9;
          clips.forEach((_, i) => run(i, false));
          st.kill();
          gone = true;
          fetch3.kill();
          seen3.kill();
          gsap.ticker.remove(tick);
          removeEventListener("pointermove", aim);
          [head, rail, ...planes, ...caps, ...shades].forEach((n) => n.removeAttribute("style"));
        };
      });
    },
    { scope: root, dependencies: [total] },
  );

  if (!total) return null;
  const show = (p: Project) => {
    setOpen(p);
    dialog.current?.showModal();
    scroller.lenis?.stop();
  };
  reels.show = (i) => show(projects[i]);
  return (
    <section ref={root} id="work" data-scene="tunnel" className="work" aria-labelledby="work-title">
      <div className="pin">
        <div className="work-head">
          <div className="prints" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {FRAMES.slice(0, 8).map((f, i) => <img key={f} className={`print-fly pf-${i}`} src={f} alt="" loading="lazy" decoding="async" />)}
          </div>
          <h2 id="work-title">Selected work</h2>
        </div>
        {ringOf.map((p, i) => {
          const still = p.coverUrl || p.posterUrl, copy = i >= total;
          return (
            <article key={`${p.id}-${i}`} className="plane" aria-label={copy ? undefined : p.title} aria-hidden={copy || undefined} data-copy={copy || undefined}>
              <button type="button" className="frame" data-tilt="" data-say={playable(p) ? "Play" : undefined} tabIndex={copy ? -1 : undefined} onClick={() => show(p)} aria-label={`Play ${p.title}`} disabled={!playable(p)}>
                <Cover p={p} />
                <span className="shade" aria-hidden="true" />
                {playable(p) && <span className="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>{parseVideo(p.videoUrl)?.kind === "file" ? "Play with sound" : "Play"}</span>}
              </button>
              {still && <span className="mirror" aria-hidden="true" style={{ backgroundImage: `url("${still}")` }} />}
            </article>
          );
        })}
        <ol className="rail" aria-label="Videos">
          {projects.map((p, i) => <li key={p.id}><button type="button" onClick={() => reels.go(i)} aria-label={`Go to ${p.title}, ${i + 1} of ${total}`}><i /></button></li>)}
        </ol>
        <div className="work-caps">
          {projects.map((p) => (
            <div key={p.id} className="work-cap">
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              <p className="meta">{[p.category, p.year].filter(Boolean).join(", ")}</p>
            </div>
          ))}
        </div>
      </div>
      <dialog ref={dialog} className="screening" aria-label={open?.title ?? "Player"} onClose={() => { setOpen(null); scroller.lenis?.start(); }} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()} data-lenis-prevent>
        {open && (
          <div className="screening-in">
            <div className="screening-bar">
              <p aria-live="polite">{open.title} <span>{at + 1} of {list.length}</span></p>
              {at > 0 && <button type="button" className="btn" onClick={() => setOpen(list[at - 1])}>Previous</button>}
              {at < list.length - 1 && <button type="button" className="btn btn-lit screening-next" onClick={() => setOpen(list[at + 1])}>Next video</button>}
              <button type="button" className="btn" onClick={() => dialog.current?.close()}>Close</button>
            </div>
            <div className="screen"><Player key={open.id} item={open} onProgress={(k) => void (reels.played = k)} onEnded={() => at < list.length - 1 && setOpen(list[at + 1])} /></div>
          </div>
        )}
      </dialog>
    </section>
  );
}

function Cover({ p }: { p: Project }) {
  const v = parseVideo(p.videoUrl);
  const still = p.coverUrl || p.posterUrl;
  if (v?.kind === "file") return <video src={lightCopy(v.src)} poster={still || undefined} muted loop playsInline preload={still ? "none" : "metadata"} tabIndex={-1} aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element
  if (still) return <img src={still} alt="" loading="lazy" />;
  return <span className="slate" aria-hidden="true" />;
}
