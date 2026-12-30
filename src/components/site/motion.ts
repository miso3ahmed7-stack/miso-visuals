"use client";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  // Mobile URL bars resize the viewport constantly; the layout uses svh so nothing needs re-measuring.
  ScrollTrigger.config({ ignoreMobileResize: true });
}

/**
 * Motion is on for everyone. Many phones and PCs report "reduce motion" just because of battery saver
 * or a performance setting, which hid the whole experience. Visitors who do want a still page use the
 * switch (MotionToggle); their choice is stored and applied to <html> before first paint.
 */
export const reducedMotion = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "off";
/** Media query handed to gsap.matchMedia. */
export const MOTION_OK = reducedMotion() ? "not all" : "all";
/** Run heavy set-up in a gap between frames. */
export const whenIdle = (fn: () => void) => { if ("requestIdleCallback" in window) requestIdleCallback(fn, { timeout: 1500 }); else setTimeout(fn, 60); };
/** Phones and small tablets: nothing is drawn in 3D live there. They get the same scenes filmed in advance. */
export const isPhone = () => typeof matchMedia !== "undefined" && matchMedia("(max-width: 860px)").matches;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

let probe: HTMLElement | null = null;
/** Height of the view with the browser's bars showing. It never changes while scrolling, so nothing laid out from it can jump. */
export const viewHeight = () => {
  if (!probe) { probe = document.createElement("i"); probe.className = "probe"; document.body.append(probe); }
  return probe.offsetHeight || innerHeight;
};

/** Follow a value smoothly, at the same speed whatever the frame rate. */
export const damp = (v: number, to: number, rate: number, dt: number) => { const x = v + (to - v) * (1 - Math.exp(-rate * dt)); return Math.abs(to - x) < 1e-4 ? to : x; };

/** Hands over how far `el` has travelled between two scroll positions, eased, so a step of a mouse wheel never shows as a step. */
export function glide(el: Element, start: string, end: string, place: (k: number) => void, rate = 9) {
  const st = ScrollTrigger.create({ trigger: el, start, end });
  let at = -1;
  const tick = (_: number, ms: number) => {
    if (at === st.progress) return;
    at = at < 0 || Math.abs(st.progress - at) > 0.6 ? st.progress : damp(at, st.progress, rate, Math.min(0.05, ms / 1000));
    place(at);
  };
  gsap.ticker.add(tick);
  return () => { gsap.ticker.remove(tick); st.kill(); };
}

/** The playhead of the opening: where it stands across the view (percent) and how far the camera has walked in (0-1). */
export const cutline = { x: 50, walk: 0 };

/** The run of videos, shared by the ring that shows them and the guide that walks visitors through them. */
export const reels = {
  /** How far the ring has turned, in cards: it only grows, so take it modulo the number of videos. -9 while it is away. */
  cur: -9,
  /** Cards per second, positive to the right. */
  flow: 0,
  titles: [] as string[],
  seen: new Set<number>(),
  /** Index of the video open in the player, or -1. */
  open: -1,
  /** 0–1 through the open video. */
  played: 0,
  /** Where card `i` of the ring stands on the screen right now. */
  rect: (() => null) as (i: number) => { left: number; width: number; bottom: number } | null,
  /** Bring a video to the front of the ring / open it in the player. */
  go: (() => {}) as (i: number) => void,
  show: (() => {}) as (i: number) => void,
};

export function scrollTo(target: string | number) {
  window.scrollTo({ top: typeof target === "number" ? target : (document.querySelector(target)?.getBoundingClientRect().top ?? 0) + scrollY, behavior: reducedMotion() ? "auto" : "smooth" });
}
export { gsap, ScrollTrigger, useGSAP };
