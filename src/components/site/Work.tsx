"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { lightCopy, parseVideo } from "@/lib/media";
import type { Project } from "@/lib/types";
import { FRAMES } from "@/lib/defaults";
import { clamp, gsap, isPhone, MOTION_OK, reels, scroller, scrollTo, ScrollTrigger, useGSAP, whenIdle } from "./motion";
import Player, { playable } from "./Player";
import type { Space } from "./space";

/** How long the ring of frames holds the screen before the first project, in project-lengths. */
const HEAD = 0.75;

/**
 * The camera flies down the beam; every project is a frame hanging in it.
 * Uploaded videos play silently inside their frame as it arrives. Opening one plays it with sound.
 */
export default function Work({ projects }: { projects: Project[] }) {
  const root = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const total = projects.length;
  const list = projects.filter(playable);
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
        const planes = [...el.querySelectorAll<HTMLElement>(".plane")];
        const caps = [...el.querySelectorAll<HTMLElement>(".work-cap")];
        const clips = planes.map((pl) => pl.querySelector("video"));
        const rail = el.querySelector<HTMLElement>(".rail")!;
        const bars = [...rail.querySelectorAll<HTMLElement>("button")];
        const times = clips.map((v, i) => () => bars[i].style.setProperty("--t", String((v!.currentTime / (v!.duration || 1)).toFixed(3))));
        clips.forEach((v, i) => v?.addEventListener("timeupdate", times[i]));
        let front = -1, dwell: ReturnType<typeof setTimeout>;
        const run = (i: number, on: boolean) => {
          const v = clips[i];
          if (!v || on === !v.paused) return;
          if (on) { v.muted = true; v.play().catch(() => {}); } else v.pause();
        };
        const place = (p: number, live = false) => {
          const cur = -1 - HEAD + p * (total + HEAD + 0.35);
          const h = cur + 1;
          reels.cur = live ? cur : -9;
          rail.style.opacity = String(clamp((h - 0.45) * 4));
          rail.style.visibility = h > 0.46 ? "visible" : "hidden";
          const now = live && cur > -0.45 ? Math.min(total - 1, Math.round(cur)) : -1;
          if (now !== front) {
            front = now;
            bars.forEach((b, i) => (b.dataset.on = String(i === now)));
            clearTimeout(dwell);
            if (now >= 0) dwell = setTimeout(() => mark(now), 2500);
          }
          head.style.transform = `translate3d(0,0,${h > 0 ? h * 1500 : h * 260}px)`;
          head.style.setProperty("--o", String(clamp(1 - (h - 0.2) * 2.2)));
          head.style.visibility = h > 0.75 ? "hidden" : "visible";
          planes.forEach((pl, i) => {
            const d = i - cur;
            // ease the approach so each frame lingers in front of the camera
            const e = Math.sign(d) * Math.pow(Math.abs(d), 1.7);
            const side = i % 2 ? -1 : 1;
            const z = d > 0 ? -e * 2100 : -e * 1500;
            pl.style.transform = `translate3d(${side * (d > 0 ? d * 34 : d * -60)}%,0,${z}px) rotateY(${clamp(d, -1, 1) * -16 * side}deg)`;
            const o = (d > 0 ? clamp(1.55 - d * 0.85) : clamp(1 + (d + 0.12) * 2.6)) * clamp((h - 0.2) * 3); // wait for the ring to clear
            pl.style.opacity = String(o);
            pl.style.visibility = o <= 0.01 ? "hidden" : "visible";
            pl.style.zIndex = String(100 - i);
            pl.dataset.front = String(Math.abs(d) < 0.45);
            if (clips[i] && live && d < 1.6 && clips[i].preload === "none") clips[i].preload = "auto";
            run(i, live && Math.abs(d) < 0.8);
            const c = clamp(1.5 - Math.abs(d) * 3.6);
            caps[i].style.opacity = String(c);
            caps[i].style.transform = `translate3d(0,${d * 70}px,0)`;
          });
        };
        // The room behind the films: prints fly in around the title, the camera passes through them, tools keep falling at the back.
        const pin = el.querySelector<HTMLElement>(".pin")!, look = { x: 0, y: 0, tx: 0, ty: 0 };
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
          if (!near || !space || reels.open >= 0) return;
          const c = -1 - HEAD + st.progress * (total + HEAD + 0.35), rise = clamp(1 - el.getBoundingClientRect().top / innerHeight);
          cur3 += (c - cur3) * 0.2;
          arrive += (rise * 0.5 + clamp((cur3 + 1 + HEAD) / 0.42) * 0.55 - arrive) * 0.12;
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
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: (s) => place(s.progress, s.isActive), onRefresh: (s) => place(s.progress, s.isActive), onToggle: (s) => place(s.progress, s.isActive) });
        place(st.progress, st.isActive);
        reels.go = (i) => scrollTo(st.start + ((i + 1 + HEAD) / (total + HEAD + 0.35)) * (st.end - st.start));
        // Tabbing to a frame flies the camera to it.
        const focus = (e: FocusEvent) => {
          const i = planes.indexOf((e.target as HTMLElement).closest(".plane") as HTMLElement);
          if (i < 0 || !(e.target as HTMLElement).matches(":focus-visible")) return;
          reels.go(i);
        };
        el.addEventListener("focusin", focus);
        return () => {
          el.removeEventListener("focusin", focus);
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
          [head, rail, ...planes, ...caps].forEach((n) => n.removeAttribute("style"));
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
    <section ref={root} id="work" data-scene="tunnel" className="work" style={{ "--planes": total + HEAD + 0.35 } as CSSProperties} aria-labelledby="work-title">
      <div className="pin">
        <div className="work-head">
          <div className="prints" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {FRAMES.slice(0, 8).map((f, i) => <img key={f} className={`print-fly pf-${i}`} src={f} alt="" loading="lazy" decoding="async" />)}
          </div>
          <h2 id="work-title">Selected work</h2>
        </div>
        {projects.map((p) => (
          <article key={p.id} className="plane" aria-label={p.title}>
            <button type="button" className="frame" data-tilt="" data-say={playable(p) ? "Play" : undefined} onClick={() => show(p)} aria-label={`Play ${p.title}`} disabled={!playable(p)}>
              <Cover p={p} />
              {playable(p) && <span className="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>{parseVideo(p.videoUrl)?.kind === "file" ? "Play with sound" : "Play"}</span>}
            </button>
          </article>
        ))}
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
