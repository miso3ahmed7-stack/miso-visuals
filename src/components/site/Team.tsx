"use client";
import { useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import Flip from "./Flip";
import type { Flipbook } from "./flipbook";
import type { Film } from "./handoff";
import { clamp, gsap, isPhone, MOTION_OK, scrollTo, ScrollTrigger, stage, useGSAP } from "./motion";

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

/** Length of the closing dive, in desks. */
const DIVE = 0.9;
/** The same scene filmed for phones: public/desk, evenly spaced over the whole run. */
const FILMED = { n: 96, w: 1080, h: 2337 };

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
        const el = root.current!, desk = el.querySelector<HTMLElement>(".desk")!, pin = desk.querySelector<HTMLElement>(".pin")!, rows = [...desk.querySelectorAll<HTMLElement>("li")];
        gsap.fromTo(el, { clipPath: "inset(0% 4% 0% 4% round 28px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none", scrollTrigger: { trigger: el, start: "top 95%", end: "top 25%", scrub: true } });
        let dark = false;
        const light = (on: boolean) => { if (on) document.documentElement.dataset.light = ""; else delete document.documentElement.dataset.light; };
        ScrollTrigger.create({ trigger: el, start: "top 44px", end: "bottom 44px", onToggle: (x) => light(x.isActive && !dark) });
        ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onToggle: (x) => void (stage.covered = x.isActive) });
        ScrollTrigger.create({ trigger: ".count", start: "top 88%", once: true, onEnter: () => el.querySelectorAll<HTMLElement>(".count").forEach((c) => (c.dataset.in = "")) });

        const filmed = isPhone() && process.env.NEXT_PUBLIC_CAPTURE !== "1";
        let film: Film | null = null, book: Flipbook | null = null, at = 0, p = 0, live = false, dead = false, on = -1;
        const st = ScrollTrigger.create({ trigger: desk, start: "top top", end: "bottom bottom", onUpdate: (x) => { p = x.progress; } });
        // The film is fetched when the section is a screen away.
        ScrollTrigger.create({ trigger: el, start: "top 200%", once: true, onEnter: () => {
          if (!filmed) return void live3d();
          canvas.current!.classList.add("filmed");
          void import("./flipbook").then((m) => { if (dead) return; book = m.makeFlipbook(canvas.current!, { ...FILMED, src: (i) => `/desk/${String(i + 1).padStart(2, "0")}.webp` }); book.load(); });
        } });
        const live3d = () => Promise.all([import("./handoff"), import("./space")]).then(([m, sp]) => { if (!dead && canvas.current) film = m.makeFilm(canvas.current, pin, sp.getSpace()); }).catch(() => {});
        ScrollTrigger.create({ trigger: desk, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; } });
        const tick = () => {
          if (!live) return;
          p = st.progress;
          at += (p - at) * 0.16;
          if (Math.abs(p - at) > 0.3) at = p; // arrived by a link, not by scrolling
          const k = at * (5 + DIVE);
          const f = k < 5 ? Math.min(4.999, 0.1 + k * 0.98) : Math.min(6, 5 + (k - 5) / DIVE);
          if (book) { book.seek(f / 6); pin.style.setProperty("--dive", clamp(f - 5).toFixed(3)); }
          film?.draw(f, performance.now());
          const deep = k > 5 + DIVE * 0.55;
          if (deep !== dark) { dark = deep; light(!deep && root.current!.getBoundingClientRect().bottom > 44); }
          const now = Math.min(n - 1, Math.floor((k / 5) * n));
          rows.forEach((r, i) => r.style.setProperty("--k", clamp((k / 5) * n - i).toFixed(3)));
          if (now !== on) { on = now; rows.forEach((r, i) => (r.dataset.on = String(i === now))); }
        };
        gsap.ticker.add(tick);
        const size = () => film?.resize();
        addEventListener("resize", size);
        const jump = rows.map((r, i) => {
          const go = () => scrollTo(st.start + ((((i + 0.62) / n) * 5) / (5 + DIVE)) * (st.end - st.start));
          r.querySelector("button")!.addEventListener("click", go);
          return () => r.querySelector("button")?.removeEventListener("click", go);
        });
        return () => {
          dead = true;
          book?.dispose();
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
        <div className="desk" style={{ "--n": n + DIVE } as CSSProperties}>
          <div className="pin">
            <ol>
              {team.roles.map((r, i) => <li key={r.id} data-on={i === 0}><button type="button"><h3>{r.title}</h3></button><p>{r.description}</p></li>)}
            </ol>
            <canvas ref={canvas} className="marks" aria-hidden="true" />
          </div>
        </div>
      )}
    </section>
  );
}
