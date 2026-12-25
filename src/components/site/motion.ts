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
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Values the scroll choreography hands to the light (Atmosphere) every frame. */
export const stage = {
  /** Strength of the horizontal flare, 0–1. */
  line: 0,
  /** Half-height of the opening the flare wraps around, in viewport heights. */
  gap: 0,
  /** True while an opaque section fills the screen, so the GPU can rest. */
  covered: false,
  velocity: 0,
  /** Progress through the hero, 0–1. */
  hero: 0,
};

/** The run of videos, shared by the tunnel that shows them and the guide that walks visitors through them. */
export const reels = {
  /** Position in the tunnel, in videos: 2 means the third one is in front. */
  cur: -9,
  titles: [] as string[],
  seen: new Set<number>(),
  /** Index of the video open in the player, or -1. */
  open: -1,
  /** 0–1 through the open video. */
  played: 0,
  go: (() => {}) as (i: number) => void,
};

export const scroller: { lenis: Lenis | null } = { lenis: null };
export function scrollTo(target: string | number) {
  if (scroller.lenis) scroller.lenis.scrollTo(target, { duration: 1.6 });
  else if (typeof target === "number") window.scrollTo(0, target);
  else document.querySelector(target)?.scrollIntoView();
}
export { gsap, ScrollTrigger, useGSAP };
