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
export const cutline = { x: 50, walk: 0, /** Where the guide stands while it pushes, in pixels from the top; 0 until the scene is there. */ floor: 0, /** The lights are on. */ up: false };

/** How the phone is held against how it was held a moment ago, -1 to 1 each way. It stays at 0 where the system keeps that to itself. */
export const tilt = { x: 0, y: 0, live: false };
if (typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches) {
  let level: [number, number] | null = null;
  addEventListener("deviceorientation", (e) => {
    if (e.gamma === null || e.beta === null || reducedMotion()) return;
    const side = innerWidth > innerHeight, a = side ? e.beta : e.gamma, b = side ? e.gamma : e.beta;
    level ??= [a, b];
    // What counts as level follows the hand slowly, so any way of holding it ends up in the middle.
    level[0] += (a - level[0]) * 0.008;
    level[1] += (b - level[1]) * 0.008;
    tilt.x = clamp((a - level[0]) / 15, -1, 1);
    tilt.y = clamp((b - level[1]) / 15, -1, 1);
    tilt.live = true;
  }, { passive: true });
}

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
  /** `from`: where on the screen the press was, so the film can grow out of it. */
  show: (() => {}) as (i: number, from?: { left: number; top: number; width: number; height: number }) => void,
  /** There is a player, and at least one film to show. */
  ready: false,
  /** Pixels a second at which the playhead of the open film passes its timeline. */
  pace: 0,
  /** The player stands in front of everything: no scene behind it has to be drawn. */
  covered: false,
};

/** Nobody can see the page: another tab, or a film in front of it. */
export const asleep = () => document.hidden || reels.covered;

export function scrollTo(target: string | number) {
  window.scrollTo({ top: typeof target === "number" ? target : (document.querySelector(target)?.getBoundingClientRect().top ?? 0) + scrollY, behavior: reducedMotion() ? "auto" : "smooth" });
}
export { gsap, ScrollTrigger, useGSAP };
