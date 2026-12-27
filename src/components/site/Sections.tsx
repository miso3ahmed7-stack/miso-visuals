"use client";
import { useRef, type CSSProperties } from "react";
import { isCutout, whatsappUrl } from "@/lib/media";
import type { SiteSettings } from "@/lib/types";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "./motion";
import Brief from "./Brief";
import Flip from "./Flip";
import MotionToggle from "./MotionToggle";
import Rich from "./Rich";

/** Lights an element's words one by one as it crosses the screen. */
function litWords(scope: HTMLElement) {
  scope.querySelectorAll("[data-lit]").forEach((el) => {
    gsap.fromTo(el.querySelectorAll("[data-w]"), { opacity: 0.14 }, { opacity: 1, stagger: 0.1, duration: 0.3, ease: "none", scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 50%", scrub: true } });
  });
}

/** The row crossing the middle of the screen, or the one under the cursor, widens and shows what it covers. */
export function Services({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const rows = [...root.current!.querySelectorAll<HTMLElement>(".svc")];
        let hover = -1;
        const place = () => {
          const mid = innerHeight * 0.5, top = rows[0].parentElement!.getBoundingClientRect().top;
          let best = hover, near = Infinity;
          if (hover < 0) rows.forEach((r, i) => { const d = Math.abs(top + r.offsetTop + r.offsetHeight / 2 - mid); if (d < near) { near = d; best = i; } });
          rows.forEach((r, i) => (r.dataset.on = String(i === best)));
        };
        const over = (e: PointerEvent) => { if (e.pointerType === "touch") return; hover = rows.indexOf((e.target as Element).closest(".svc") as HTMLElement); place(); };
        const out = () => { hover = -1; };
        const list = rows[0].parentElement!;
        list.addEventListener("pointerover", over);
        list.addEventListener("pointerleave", out);
        ScrollTrigger.create({ trigger: root.current, start: "top bottom", end: "bottom top", onUpdate: () => { hover = -1; place(); }, onRefresh: place });
        return () => {
          list.removeEventListener("pointerover", over);
          list.removeEventListener("pointerleave", out);
          rows.forEach((r) => delete r.dataset.on);
        };
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} id="services" data-scene="services" className="services" aria-labelledby="services-title">
      <h2 id="services-title"><Flip text="What we do" /></h2>
      <ul>
        {s.services.map((x) => <li key={x.id} className="svc" data-rise=""><h3>{x.title}</h3><p>{x.description}</p></li>)}
      </ul>
    </section>
  );
}

/** A cut-out portrait stands in the light with the name behind it; the copy follows below. */
export function About({ s }: { s: SiteSettings }) {
  const root = useRef<HTMLElement>(null);
  const cutout = isCutout(s.about.imageUrl);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        litWords(root.current!);
        if (cutout) {
          gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".stand", start: "top 85%", end: "bottom bottom", scrub: true } })
            .fromTo(".stand-man", { yPercent: 16, scale: 0.94 }, { yPercent: 0, scale: 1, duration: 0.62, ease: "power2.out" }, 0)
            .fromTo(".stand-a", { xPercent: 45, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.5, ease: "power2.out" }, 0.14)
            .fromTo(".stand-b", { xPercent: -45, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.5, ease: "power2.out" }, 0.14)
            .fromTo(".stand-role", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.2 }, 0.55)
            .to(".stand-man", { scale: 1.05, duration: 0.38 }, 0.62);
        } else {
          gsap.fromTo(".portrait-in", { yPercent: -7, scale: 1.15 }, { yPercent: 7, scale: 1.15, ease: "none", scrollTrigger: { trigger: ".portrait", start: "top bottom", end: "bottom top", scrub: true } });
        }
      });
    },
    { scope: root, dependencies: [cutout] },
  );
  const names = s.ownerName.trim().split(/\s+/);
  const last = names.length > 1 ? names.pop() : "";
  const copy = (
    <>
      <p className="lead" data-lit=""><Rich text={s.about.heading} /></p>
      <div className="about-text">{s.about.paragraphs.map((p, i) => <p key={i} data-rise="">{p}</p>)}</div>
    </>
  );
  if (cutout) {
    return (
      <section ref={root} id="about" aria-labelledby="about-title">
        <div className="stand" data-scene="portrait">
          <div className="pin">
            <h2 id="about-title"><span className="stand-a">{names.join(" ")}</span> <span className="stand-b">{last}</span></h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="stand-man" src={s.about.imageUrl} alt={s.about.imageAlt} loading="lazy" />
            <p className="stand-role">{s.role}</p>
          </div>
        </div>
        <div className="about-below" data-scene="about">{copy}</div>
      </section>
    );
  }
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
        {copy}
      </div>
    </section>
  );
}

export function Contact({ s }: { s: SiteSettings }) {
  const c = s.contact;
  return (
    <section id="contact" data-scene="contact" className="contact" aria-labelledby="contact-title">
      <h2 id="contact-title"><Flip text={c.headlineLine1} /><br /><Flip text={c.headlineLine2} /></h2>
      <div className="contact-in">
        <div className="contact-side" data-rise="">
          <p>{c.note}</p>
          <p className="lines">
            <a href={whatsappUrl(c)} target="_blank" rel="noopener noreferrer"><span>WhatsApp</span><b>{c.phone}</b></a>
            <a href={c.instagramUrl} target="_blank" rel="noopener noreferrer"><span>Instagram</span><b>{c.instagramHandle}</b></a>
          </p>
        </div>
        <Brief contact={c} brand={s.brand} />
      </div>
      <footer>
        <div className="foot-cols">
          <p className="foot-line">{s.footer.tagline}</p>
          <nav aria-label="Footer">
            <a href="#formats">What we make</a><a href="#work">Work</a><a href="#before-after">Before &amp; After</a><a href="#services">Services</a><a href="#team">Team</a><a href="#about">About</a>
          </nav>
          <div>
            <a href={whatsappUrl(c)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a href={c.instagramUrl} target="_blank" rel="noopener noreferrer">Instagram</a>
            <MotionToggle />
          </div>
        </div>
        <p className="foot-mark" aria-hidden="true" style={{ "--n": s.brand.length } as CSSProperties}>{s.brand.includes("_") ? <>{s.brand.split("_")[0]}<b />{s.brand.split("_").slice(1).join("_")}</> : s.brand}</p>
        <div className="foot-end"><p>© {new Date().getFullYear()} {s.brand}</p><p>{s.footer.note}</p></div>
      </footer>
    </section>
  );
}
