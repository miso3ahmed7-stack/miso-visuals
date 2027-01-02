"use client";
import { useRef, type CSSProperties } from "react";
import type { SiteSettings } from "@/lib/types";
import Flip from "./Flip";
import Lamps from "./Lamps";
import { clamp, damp, gsap, isPhone, MOTION_OK, ScrollTrigger, useGSAP } from "./motion";

/** A frame of finished work for each service (public/frames), in the order of the services, and how far down its picture starts. */
const SHOTS: [frame: string, from: number][] = [["05", 40], ["02", 26], ["08", 26], ["06", 30], ["07", 26], ["03", 26]];

/** The services as a deck of cards in space: the one in front is thrown past the viewer and the next comes forward. */
export default function Services({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const n = s.services.length;
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const el = root.current!, cards = [...el.querySelectorAll<HTMLElement>(".svc")], shots = cards.map((c) => c.querySelector("img")!), shades = cards.map((c) => c.querySelector("i")!);
        const lift = isPhone() ? -7.6 : -11.5; // how far each card behind shows above the one in front
        let live = false, at = 0, t = 0;
        const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom" });
        const see = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; } });
        const tick = (_: number, ms: number) => {
          if (!live || document.hidden) return;
          const dt = Math.min(0.05, ms / 1000);
          t += dt;
          at = Math.abs(st.progress - at) > 0.4 ? st.progress : damp(at, st.progress, 9, dt);
          // Most of the way each card stands still to be read; the change itself is quick.
          const q = clamp(at * 1.02) * (n - 1), a = Math.floor(q), f = clamp((q - a - 0.28) / 0.6), c = a + f * f * f * (f * (f * 6 - 15) + 10), arrive = clamp((el.getBoundingClientRect().top / innerHeight) * 1.1);
          cards.forEach((card, i) => {
            const d = i - c;
            if (d < -0.98 || d > 3.2) { card.style.visibility = "hidden"; return; }
            card.style.visibility = "visible";
            const k = clamp(-d), out = k * k * (3 - 2 * k), back = Math.max(0, d);
            // At rest it breathes; on its way out it swings past the camera.
            const calm = (1 - clamp(Math.abs(d) * 1.6)) * (1 - arrive);
            const rx = arrive * 34 + out * 16 + Math.sin(t * 0.9) * 1.6 * calm, ry = out * -52 + Math.sin(t * 0.7 + 1) * 3.4 * calm, rz = out * -11;
            card.style.transform = `perspective(1300px) translate3d(${(out * -88).toFixed(2)}%,${(back * lift - out * 16 + arrive * back * 26).toFixed(2)}%,${(back * -170 + out * 260).toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
            card.style.setProperty("--s", `${(ry * -3.2 + rz * 2 + (1 - clamp(d)) * 40 + 30).toFixed(1)}%`);
            card.style.opacity = (clamp((3.2 - d) * 3) * clamp((1 - k) * 3)).toFixed(3);
            shades[i].style.opacity = (Math.min(0.8, back * 0.42)).toFixed(3);
            shots[i].style.transform = `translate3d(0,${(clamp(d, -1, 1) * -5).toFixed(2)}%,0) scale(1.12)`;
          });
        };
        gsap.ticker.add(tick);
        return () => {
          gsap.ticker.remove(tick);
          st.kill();
          see.kill();
          [...cards, ...shots, ...shades].forEach((x) => x.removeAttribute("style"));
        };
      });
    },
    { scope: root, dependencies: [n] },
  );
  return (
    <section ref={root} id="services" data-scene="services" className="services" style={{ "--n": n } as CSSProperties} aria-labelledby="services-title">
      <div className="pin">
        <Lamps set="deck" at=".services" />
        <h2 id="services-title"><Flip text="What we do" /></h2>
        <ul>
          {s.services.map((x, i) => (
            <li key={x.id} className="svc" style={{ zIndex: n - i }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="svc-shot"><img src={`/frames/${SHOTS[i % SHOTS.length][0]}.webp`} style={{ objectPosition: `50% ${SHOTS[i % SHOTS.length][1]}%` }} alt="" loading="lazy" decoding="async" /></span>
              <div><h3>{x.title}</h3><p>{x.description}</p></div>
              <i aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
