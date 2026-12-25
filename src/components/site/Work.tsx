"use client";
import { useRef, useState, type CSSProperties } from "react";
import { FRAMES } from "@/lib/defaults";
import { parseVideo } from "@/lib/media";
import type { Project } from "@/lib/types";
import { clamp, gsap, MOTION_OK, scroller, scrollTo, ScrollTrigger, useGSAP } from "./motion";
import Player, { playable } from "./Player";

/** How long the ring of frames holds the screen before the first project, in project-lengths. */
const HEAD = 0.75;

/**
 * The camera flies down the beam; every project is a frame hanging in it.
 * Uploaded videos play silently inside their frame as it arrives. Opening one plays it with sound.
 */
export default function Work({ projects, instagramUrl }: { projects: Project[]; instagramUrl: string }) {
  const root = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const total = projects.length;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!;
        const head = el.querySelector<HTMLElement>(".work-head")!;
        const planes = [...el.querySelectorAll<HTMLElement>(".plane")];
        const caps = [...el.querySelectorAll<HTMLElement>(".work-cap")];
        const clips = planes.map((pl) => pl.querySelector("video"));
        const run = (i: number, on: boolean) => {
          const v = clips[i];
          if (!v || on === !v.paused) return;
          if (on) { v.muted = true; v.play().catch(() => {}); } else v.pause();
        };
        const place = (p: number, live = false) => {
          const cur = -1 - HEAD + p * (total + HEAD + 0.35);
          const h = cur + 1;
          head.style.transform = `translate3d(0,0,${h > 0 ? h * 1500 : h * 260}px)`;
          head.style.setProperty("--o", String(clamp(1 - (h - 0.2) * 2.2)));
          head.style.setProperty("--spin", `${h * -150}deg`);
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
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: (s) => place(s.progress, s.isActive), onRefresh: (s) => place(s.progress, s.isActive), onToggle: (s) => place(s.progress, s.isActive) });
        place(st.progress, st.isActive);
        // Tabbing to a frame flies the camera to it.
        const focus = (e: FocusEvent) => {
          const i = planes.indexOf((e.target as HTMLElement).closest(".plane") as HTMLElement);
          if (i < 0 || !(e.target as HTMLElement).matches(":focus-visible")) return;
          scrollTo(st.start + ((i + 1 + HEAD) / (total + HEAD + 0.35)) * (st.end - st.start));
        };
        el.addEventListener("focusin", focus);
        return () => {
          el.removeEventListener("focusin", focus);
          clips.forEach((_, i) => run(i, false));
          st.kill();
          [head, ...planes, ...caps].forEach((n) => n.removeAttribute("style"));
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
  return (
    <section ref={root} id="work" data-scene="tunnel" className="work" style={{ "--planes": total + HEAD + 0.35 } as CSSProperties} aria-labelledby="work-title">
      <div className="pin">
        <div className="work-head">
          <div className="ring" aria-hidden="true" style={{ "--n": FRAMES.length } as CSSProperties}>
            <div className="ring-spin">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {FRAMES.map((f, i) => <img key={f} src={f} alt="" fetchPriority="low" decoding="async" style={{ "--i": i } as CSSProperties} />)}
            </div>
          </div>
          <h2 id="work-title">Selected work</h2>
        </div>
        {projects.map((p) => (
          <article key={p.id} className="plane" aria-label={p.title}>
            <button type="button" className="frame" data-tilt="" onClick={() => show(p)} aria-label={`Play ${p.title}`} disabled={!playable(p)}>
              <Cover p={p} />
              {playable(p) && <span className="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>{parseVideo(p.videoUrl)?.kind === "file" ? "Play with sound" : "Play"}</span>}
            </button>
          </article>
        ))}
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
      <p className="work-more"><a className="btn" href={instagramUrl} target="_blank" rel="noopener noreferrer">More on Instagram</a></p>
      <dialog ref={dialog} className="screening" aria-label={open?.title ?? "Player"} onClose={() => { setOpen(null); scroller.lenis?.start(); }} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()} data-lenis-prevent>
        {open && (
          <div className="screening-in">
            <div className="screening-bar">
              <p>{open.title}</p>
              <button type="button" className="btn" onClick={() => dialog.current?.close()}>Close</button>
            </div>
            <div className="screen"><Player item={open} /></div>
          </div>
        )}
      </dialog>
    </section>
  );
}

function Cover({ p }: { p: Project }) {
  const v = parseVideo(p.videoUrl);
  const still = p.coverUrl || p.posterUrl;
  if (v?.kind === "file") return <video src={v.src} poster={still || undefined} muted loop playsInline preload={still ? "none" : "metadata"} tabIndex={-1} aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element
  if (still) return <img src={still} alt="" loading="lazy" />;
  return <span className="slate" aria-hidden="true" />;
}
