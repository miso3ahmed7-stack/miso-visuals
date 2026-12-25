"use client";
import { useEffect, useRef, type RefObject } from "react";
import { clamp, reducedMotion, stage } from "./motion";

/**
 * The hero wordmark as real metal. Each letter is extruded and placed exactly over its HTML twin,
 * so if WebGL or the download fails, the plain heading underneath is still there.
 */
export default function Wordmark3D({ hero }: { hero: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    let dead = false;
    let stop: (() => void) | undefined;
    void Promise.all([import("./wordmark-scene"), document.fonts.ready])
      .then(([{ mountWordmark }]) => {
        if (!dead && ref.current && hero.current) stop = mountWordmark(ref.current, hero.current, () => ({ p: stage.hero, k: clamp(stage.hero / 0.17) }));
      })
      .catch(() => {}); // keep the HTML wordmark
    return () => {
      dead = true;
      stop?.();
    };
  }, [hero]);
  return <canvas ref={ref} className="wm-3d" aria-hidden="true" />;
}
