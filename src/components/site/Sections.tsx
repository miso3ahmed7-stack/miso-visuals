"use client";
import { useRef, type CSSProperties } from "react";
import { isCutout, whatsappUrl } from "@/lib/media";
import type { SiteSettings } from "@/lib/types";
import { glide, gsap, MOTION_OK, useGSAP } from "./motion";
import Brief from "./Brief";
import Flip from "./Flip";
import Lamps from "./Lamps";
import MotionToggle from "./MotionToggle";
import Rich from "./Rich";

/** Lights an element's words one by one as it crosses the screen. */
function litWords(scope: HTMLElement) {
  scope.querySelectorAll("[data-lit]").forEach((el) => {
    gsap.fromTo(el.querySelectorAll("[data-w]"), { opacity: 0.14 }, { opacity: 1, stagger: 0.1, duration: 0.3, ease: "none", scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 50%", scrub: 0.5 } });
  });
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
          gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".stand", start: "top 85%", end: "bottom bottom", scrub: 0.5 } })
            .fromTo(".stand-man", { yPercent: 16, scale: 0.94 }, { yPercent: 0, scale: 1, duration: 0.62, ease: "power2.out" }, 0)
            .fromTo(".stand-a", { xPercent: 45, rotationY: -70, transformPerspective: 900, opacity: 0 }, { xPercent: 0, rotationY: 0, opacity: 1, duration: 0.5, ease: "power2.out" }, 0.14)
            .fromTo(".stand-b", { xPercent: -45, rotationY: 70, transformPerspective: 900, opacity: 0 }, { xPercent: 0, rotationY: 0, opacity: 1, duration: 0.5, ease: "power2.out" }, 0.14)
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
            <Lamps set="stand" at=".stand" />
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
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        // The form stands up out of the floor as it arrives.
        const panel = root.current!.querySelector<HTMLElement>(".contact-in")!;
        const stop = glide(panel, "top 105%", "top 45%", (k) => { panel.style.transform = k > 0 && k < 1 ? `perspective(1200px) translate3d(0,${((1 - k) * 70).toFixed(1)}px,0) rotateX(${((1 - k) * -32).toFixed(2)}deg)` : "none"; });
        return () => { stop(); panel.removeAttribute("style"); };
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} id="contact" data-scene="contact" className="contact" aria-labelledby="contact-title">
      <Lamps set="finale" at=".contact" />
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
