"use client";
import { useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import Flip from "./Flip";
import type { Film } from "./handoff";
import { clamp, gsap, MOTION_OK, scrollTo, ScrollTrigger, stage, useGSAP } from "./motion";

/** A number whose digits roll into place like a counter, once, when it is first seen. */
function Count({ value }: { value: number }) {
  const text = value.toLocaleString("en-US");
  return (
    <span className="count" aria-label={`${text}+`} role="text">
      <span aria-hidden="true">
        {[...text].map((d, i) => (/\d/.test(d) ? <span key={i} className="reel-d" style={{ "--d": d, "--i": i } as CSSProperties}><i>{Array.from({ length: 10 }, (_, n) => <b key={n}>{n}</b>)}</i></span> : <span key={i}>{d}</span>))}
        <span className="plus">+</span>
      </span>
    </span>
  );
}

/** Who does the work: the claim, the numbers, then one shot handed from desk to desk as you scroll. */
export default function Team({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { team } = s;
  const n = team.roles.length;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, desk = el.querySelector<HTMLElement>(".desk")!, rows = [...desk.querySelectorAll<HTMLElement>("li")];
        gsap.fromTo(el, { clipPath: "inset(0% 4% 0% 4% round 28px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none", scrollTrigger: { trigger: el, start: "top 95%", end: "top 25%", scrub: true } });
        const light = (on: boolean) => { if (on) document.documentElement.dataset.light = ""; else delete document.documentElement.dataset.light; };
        ScrollTrigger.create({ trigger: el, start: "top 44px", end: "bottom 44px", onToggle: (x) => light(x.isActive) });
        ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onToggle: (x) => void (stage.covered = x.isActive) });
        ScrollTrigger.create({ trigger: ".count", start: "top 88%", once: true, onEnter: () => el.querySelectorAll<HTMLElement>(".count").forEach((c) => (c.dataset.in = "")) });

        let film: Film | null = null, at = 0, p = 0, live = false, dead = false, on = -1;
        const st = ScrollTrigger.create({ trigger: desk, start: "top top", end: "bottom bottom", onUpdate: (x) => { p = x.progress; } });
        // The film is fetched when the section is a screen away.
        ScrollTrigger.create({ trigger: el, start: "top 200%", once: true, onEnter: () => void import("./handoff").then((m) => { if (!dead && canvas.current) film = m.makeFilm(canvas.current); }).catch(() => {}) });
        ScrollTrigger.create({ trigger: desk, start: "top 90%", end: "bottom 10%", onToggle: (x) => { live = x.isActive; } });
        const tick = () => {
          if (!live) return;
          p = st.progress;
          at += (p - at) * 0.16;
          const k = at * 5;
          film?.draw(Math.min(4.999, 0.12 + k * 0.976), performance.now());
          const now = Math.min(n - 1, Math.floor((k / 5) * n));
          rows.forEach((r, i) => r.style.setProperty("--k", clamp((k / 5) * n - i).toFixed(3)));
          if (now !== on) { on = now; rows.forEach((r, i) => (r.dataset.on = String(i === now))); }
        };
        gsap.ticker.add(tick);
        const size = () => film?.resize();
        addEventListener("resize", size);
        const jump = rows.map((r, i) => {
          const go = () => scrollTo(st.start + ((i + 0.62) / n) * (st.end - st.start));
          r.querySelector("button")!.addEventListener("click", go);
          return () => r.querySelector("button")?.removeEventListener("click", go);
        });
        return () => {
          dead = true;
          jump.forEach((f) => f());
          gsap.ticker.remove(tick);
          removeEventListener("resize", size);
          stage.covered = false;
          light(false);
        };
      });
    },
    { scope: root, dependencies: [n] },
  );

  return (
    <section ref={root} id="team" data-name="Team" className="team" aria-labelledby="team-title">
      <div className="team-head">
        <h2 id="team-title"><Flip text={team.line1} /><br /><Flip text={team.line2} /></h2>
        <p data-rise="">{team.text}</p>
        {team.stats.length > 0 && (
          <ul className="stats">
            {team.stats.map((x) => <li key={x.id}><Count value={x.value} /><span>{x.label}</span></li>)}
          </ul>
        )}
      </div>
      {n > 0 && (
        <div className="desk" style={{ "--n": n } as CSSProperties}>
          <div className="pin">
            <ol>
              {team.roles.map((r, i) => <li key={r.id} data-on={i === 0}><button type="button"><h3>{r.title}</h3></button><p>{r.description}</p></li>)}
            </ol>
            <canvas ref={canvas} aria-hidden="true" />
          </div>
        </div>
      )}
    </section>
  );
}
