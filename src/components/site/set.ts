import { picture, type Box, type Stage, type Tex } from "./gl";
import { isPhone } from "./motion";

/** The studio, filmed in Blender (blender/stage.py) in the same perspective as the scenes that stand in it. Sizes are in halves of the screen's height. */
const SETS = { takes: { wide: [8.4, 3.9], tall: [2.75, 4.8] }, hall: { wide: [8.4, 4.2], tall: [2.75, 5.2] }, work: { wide: [7, 3.9], tall: [2.3, 4.5] } } as const;
const FULL: Box = [0, 0, 1, 1];

/** Loads one view of the studio onto a stage. `draw` puts it behind a screen of height `h` that stands at `x`, `y`. */
export function backdrop(gl: Stage, name: keyof typeof SETS) {
  const way = isPhone() ? "tall" : "wide", [W, H] = SETS[name][way], tex: Tex = gl.tex();
  picture(`/set/${name}-${way}.webp`).then((b) => { if (gl.alive) gl.fill(tex, b, b.width, b.height); b.close(); }).catch(() => {});
  return {
    get ready() { return tex.w > 0; },
    draw(x: number, y: number, h: number, shade: number, grow = 1) {
      if (shade > 0.01) gl.draw({ x, y, w: (W * h * grow) / 2, h: (H * h * grow) / 2, raw: tex, fin: tex, rawBox: FULL, finBox: FULL, cut: -9, shade });
    },
  };
}
export type Backdrop = ReturnType<typeof backdrop>;
