"use client";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type Lenis from "lenis";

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

/** Shared between the scenes and the light behind them. */
export const stage = {
  /** True while an opaque section fills the screen, so the GPU can rest. */
  covered: false,
};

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
  /** Bring a video to the front of the ring / open it in the player. */
  go: (() => {}) as (i: number) => void,
  show: (() => {}) as (i: number) => void,
};

export const scroller: { lenis: Lenis | null } = { lenis: null };
export function scrollTo(target: string | number) {
  if (scroller.lenis) scroller.lenis.scrollTo(target, { duration: 1.6 });
  else window.scrollTo({ top: typeof target === "number" ? target : (document.querySelector(target)?.getBoundingClientRect().top ?? 0) + scrollY, behavior: reducedMotion() ? "auto" : "smooth" });
}
export { gsap, ScrollTrigger, useGSAP };
