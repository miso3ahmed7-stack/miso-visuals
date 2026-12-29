"use client";
import { useEffect, useRef } from "react";
import { scroller } from "./motion";
import WhatsAppIcon from "./WhatsApp";

const LINKS = [["#work", "Work"], ["#before-after", "Before & After"], ["#services", "Services"], ["#team", "Team"], ["#process", "Process"], ["#about", "About"], ["#contact", "Contact"]];
const pad = (n: number) => String(n).padStart(2, "0");

export default function Nav({ brand, links, whatsapp }: { brand: string; links: string[]; whatsapp: string }) {
  const code = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const head = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const shown = LINKS.filter(([h]) => links.includes(h));

  // The page is a two-minute, 24 fps reel: scrolling scrubs its timecode.
  useEffect(() => {
    let raf = 0, y = scrollY;
    const paint = () => {
      raf = 0;
      head.current!.dataset.top = String(scrollY < innerHeight * 0.3);
      // The bar steps aside while reading on, and returns as soon as the page moves back.
      if (Math.abs(scrollY - y) > 6) { head.current!.dataset.away = String(scrollY > y && scrollY > innerHeight * 0.6); y = scrollY; }
      const p = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
      const f = Math.round(p * 120 * 24);
      if (code.current) code.current.textContent = `${pad(Math.floor(f / 1440))}:${pad(Math.floor(f / 24) % 60)}:${pad(f % 24)}`;
      if (bar.current) bar.current.style.transform = `scaleY(${p})`;
    };
    const on = () => { raf ||= requestAnimationFrame(paint); };
    paint();
    addEventListener("scroll", on, { passive: true });
    return () => { removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, []);

  const toggle = (open: boolean) => {
    if (open) { menu.current?.showModal(); scroller.lenis?.stop(); }
    else menu.current?.close();
  };
  return (
    <>
      <header ref={head} className="nav" data-top="true">
        <a href="#top" className="nav-brand">{brand}</a>
        <nav aria-label="Main">{shown.slice(0, -1).map(([h, l]) => <a key={h} href={h}>{l}</a>)}</nav>
        <a className="nav-wa" data-magnet="" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Message on WhatsApp"><WhatsAppIcon /></a>
        <a className="btn btn-lit nav-go" data-magnet="" href="#contact">Start a project</a>
        <button type="button" className="btn nav-menu" onClick={() => toggle(true)} aria-haspopup="dialog">Menu</button>
      </header>
      <div className="hud" aria-hidden="true"><span ref={code}>00:00:00</span><span className="hud-bar"><i ref={bar} /></span></div>
      <dialog ref={menu} className="menu" aria-label="Menu" onClose={() => scroller.lenis?.start()}>
        <button type="button" className="btn" onClick={() => toggle(false)}>Close</button>
        <nav aria-label="Menu">{shown.map(([h, l]) => <a key={h} href={h} onClick={() => toggle(false)}>{l}</a>)}</nav>
      </dialog>
    </>
  );
}
