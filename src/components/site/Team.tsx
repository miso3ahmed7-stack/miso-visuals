"use client";
import { useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import Flip from "./Flip";
import type { Flipbook } from "./flipbook";
import { clamp, damp, gsap, MOTION_OK, scrollTo, ScrollTrigger, useGSAP } from "./motion";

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
/** The scene, filmed in advance: public/desk, evenly spaced over the whole run. */
const FILMED = { n: 191, w: 810, h: 1753 };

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
        let dark = false;
        const light = (on: boolean) => { if (on) document.documentElement.dataset.light = ""; else delete document.documentElement.dataset.light; };
        ScrollTrigger.create({ trigger: el, start: "top 44px", end: "bottom 44px", onToggle: (x) => light(x.isActive && !dark) });
        ScrollTrigger.create({ trigger: ".count", start: "top 88%", once: true, onEnter: () => el.querySelectorAll<HTMLElement>(".count").forEach((c) => (c.dataset.in = "")) });

        let book: Flipbook | null = null, at = 0, p = 0, live = false, dead = false, on = -1;
        const st = ScrollTrigger.create({ trigger: desk, start: "top top", end: "bottom bottom" });
        // The film is fetched when the section is a screen or two away.
        ScrollTrigger.create({ trigger: el, start: "top 200%", once: true, onEnter: () => {
          void import("./flipbook").then((m) => { if (dead) return; book = m.makeFlipbook(canvas.current!, { ...FILMED, src: (i) => `/desk/${String(i + 1).padStart(3, "0")}.webp` }); book.load(); });
        } });
        ScrollTrigger.create({ trigger: desk, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; } });
        const tick = (_: number, ms: number) => {
          if (!live) return;
          p = st.progress;
          at = damp(at, p, 11, Math.min(0.05, ms / 1000));
          if (Math.abs(p - at) > 0.3) at = p; // arrived by a link, not by scrolling
          const k = at * (5 + DIVE);
          const f = k < 5 ? Math.min(4.999, 0.1 + k * 0.98) : Math.min(6, 5 + (k - 5) / DIVE);
          if (book) { book.seek(f / 6); pin.style.setProperty("--dive", clamp(f - 5).toFixed(3)); }
          const deep = k > 5 + DIVE * 0.55;
          if (deep !== dark) { dark = deep; light(!deep && root.current!.getBoundingClientRect().bottom > 44); }
          const now = Math.min(n - 1, Math.floor((k / 5) * n));
          rows.forEach((r, i) => r.style.setProperty("--k", clamp((k / 5) * n - i).toFixed(3)));
          if (now !== on) { on = now; rows.forEach((r, i) => (r.dataset.on = String(i === now))); }
        };
        gsap.ticker.add(tick);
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
