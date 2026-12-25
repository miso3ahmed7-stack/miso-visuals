"use client";
import { useRef } from "react";
import type { SiteSettings } from "@/lib/types";
import { clamp, gsap, MOTION_OK, ScrollTrigger, useGSAP } from "./motion";
import MotionToggle from "./MotionToggle";
import Rich from "./Rich";

/** Lights an element's words one by one as it crosses the screen. */
function litWords(scope: HTMLElement) {
  scope.querySelectorAll("[data-lit]").forEach((el) => {
    gsap.fromTo(el.querySelectorAll("[data-w]"), { opacity: 0.14 }, { opacity: 1, stagger: 0.1, duration: 0.3, ease: "none", scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 50%", scrub: true } });
  });
}

/** Whatever crosses the middle of the screen is in focus: wider, brighter, glowing. */
export function Services({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const rows = [...root.current!.querySelectorAll<HTMLElement>(".svc")];
        const place = () => {
          const mid = innerHeight * 0.52;
          rows.forEach((r) => {
            const b = r.getBoundingClientRect();
            const k = clamp(1.15 - Math.abs(b.top + b.height / 2 - mid) / (b.height * 1.25));
            r.style.setProperty("--k", k.toFixed(3));
          });
        };
        ScrollTrigger.create({ trigger: root.current, start: "top bottom", end: "bottom top", onUpdate: place, onRefresh: place });
        place();
        return () => rows.forEach((r) => r.style.removeProperty("--k"));
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} id="services" data-scene="services" className="services" aria-labelledby="services-title">
      <h2 id="services-title">What I bring to the frame</h2>
      <ul>
        {s.services.map((x) => (
          <li key={x.id} className="svc"><h3>{x.title}</h3><p>{x.description}</p></li>
        ))}
      </ul>
    </section>
  );
}

export function About({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        litWords(root.current!);
        gsap.fromTo(".portrait-in", { yPercent: -7, scale: 1.15 }, { yPercent: 7, scale: 1.15, ease: "none", scrollTrigger: { trigger: ".portrait", start: "top bottom", end: "bottom top", scrub: true } });
      });
    },
    { scope: root },
  );
  const initials = s.ownerName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2);
  return (
    <section ref={root} id="about" data-scene="about" className="about" aria-labelledby="about-title">
      <div className="portrait">
        <div className="portrait-in">
          {s.about.imageUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={s.about.imageUrl} alt={s.about.imageAlt} loading="lazy" />
            : <span className="mono" aria-hidden="true">{initials}</span>}
        </div>
      </div>
      <div className="about-copy">
        <h2 id="about-title">{s.ownerName}</h2>
        <p className="role">{s.role}</p>
        <p className="lead" data-lit=""><Rich text={s.about.heading} /></p>
        {s.about.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      </div>
    </section>
  );
}

export function Contact({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => litWords(root.current!));
    },
    { scope: root },
  );
  const c = s.contact;
  const words = c.headlineLine2.trim().split(/\s+/);
  const last = words.pop() ?? "";
  return (
    <section ref={root} id="contact" data-scene="contact" className="contact" aria-labelledby="contact-title">
      <h2 id="contact-title" data-lit="">
        <Rich text={c.headlineLine1} /> <Rich text={words.join(" ")} /> <span data-w="" className="w burn">{last}</span>
      </h2>
      <p className="contact-note">{c.note}</p>
      <div className="lines">
        <a href={c.instagramUrl} target="_blank" rel="noopener noreferrer"><span>Message on Instagram</span><b>{c.instagramHandle}</b></a>
        <a href={`tel:${c.phoneIntl}`}><span>Call</span><b>{c.phone}</b></a>
      </div>
      <footer>
        <p>{s.footer.tagline}</p>
        <p>{s.footer.note}</p>
        <p>© {new Date().getFullYear()} {s.brand}, {s.ownerName}</p>
        <MotionToggle />
      </footer>
    </section>
  );
}
