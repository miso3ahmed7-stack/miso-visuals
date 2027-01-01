"use client";
import { useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import Desks from "./Desks";
import Flip from "./Flip";
import Lamps from "./Lamps";
import { clamp, gsap, MOTION_OK, scrollTo, ScrollTrigger, useGSAP } from "./motion";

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

/** Who does the work: the claim, the numbers, then the camera goes from desk to desk as you scroll. */
export default function Team({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const { team } = s;
  const n = team.roles.length;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, desk = el.querySelector<HTMLElement>(".desk"), rows = [...el.querySelectorAll<HTMLElement>(".desk li")];
        ScrollTrigger.create({ trigger: ".count", start: "top 88%", once: true, onEnter: () => el.querySelectorAll<HTMLElement>(".count").forEach((c) => (c.dataset.in = "")) });
        if (!desk) return;
        const st = ScrollTrigger.create({ trigger: desk, start: "top top", end: "bottom bottom" });
        const jump = rows.map((r, i) => {
          const go = () => scrollTo(st.start + (i / Math.max(1, n - 1)) * (st.end - st.start));
          r.querySelector("button")!.addEventListener("click", go);
          return () => r.querySelector("button")?.removeEventListener("click", go);
        });
        return () => jump.forEach((f) => f());
      });
    },
    { scope: root, dependencies: [n] },
  );

  const seen = useRef(-1);
  /** The camera says where it is; the list follows. */
  const follow = (front: number, at: number) => {
    const rows = root.current!.querySelectorAll<HTMLElement>(".desk li");
    rows.forEach((r, i) => r.style.setProperty("--k", clamp(at - i + 1).toFixed(3)));
    if (front === seen.current) return;
    seen.current = front;
    rows.forEach((r, i) => (r.dataset.on = String(i === Math.min(front, n - 1))));
  };

  return (
    <section ref={root} id="team" data-name="Team" className="team" aria-labelledby="team-title">
      <div className="team-head">
        <Lamps set="team" at=".team-head" />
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
            <Desks go={follow} />
            <i className="scrim" aria-hidden="true" />
            <ol>
              {team.roles.map((r, i) => <li key={r.id} data-on={i === 0}><button type="button"><h3>{r.title}</h3></button><p>{r.description}</p></li>)}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
