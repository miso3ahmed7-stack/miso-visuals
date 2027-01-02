import { makeStage, type Stage } from "./gl";

/**
 * One drawing surface for the scenes that need light but have their pictures in the page: it stands off the page, and each of
 * them copies its own frame from it. A phone allows a handful of these, and such scenes are never more than two at a time.
 */
let desk: { canvas: HTMLCanvasElement; gl: Stage } | null | undefined;
export const shared = () => {
  if (desk === undefined) {
    const canvas = document.createElement("canvas"), gl = makeStage(canvas, () => { desk = undefined; }, true);
    desk = gl ? { canvas, gl } : null;
  }
  return desk;
};
