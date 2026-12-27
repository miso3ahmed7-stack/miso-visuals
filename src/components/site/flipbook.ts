/**
 * Film under the finger: a run of still frames, shown by position. Files are kept compressed; only the few frames around
 * the current one are decoded, off the main thread, so a long full-resolution run stays light in memory.
 */
export type Flipbook = { seek: (k: number) => void; load: () => void; dispose: () => void };

export function makeFlipbook(canvas: HTMLCanvasElement, opt: { n: number; w: number; h: number; src: (i: number) => string; onDraw?: () => void }): Flipbook {
  const { n, w, h, src } = opt, c = canvas.getContext("2d", { alpha: false })!, REACH = 4;
  const files: (Blob | undefined)[] = [], open = new Map<number, ImageBitmap>(), busy = new Set<number>();
  let at = 0, shown = -1, started = false, dead = false, next = 0;
  canvas.width = w;
  canvas.height = h;
  // Every eighth frame first, then the ones between: an early scroll is coarse, never blank.
  const order = [8, 4, 2, 1].flatMap((s) => Array.from({ length: n }, (_, i) => i).filter((i) => i % s === 0 && (s === 8 || i % (s * 2) !== 0)));
  const near = (has: (i: number) => boolean) => { for (let d = 0; d < n; d++) { if (at - d >= 0 && has(at - d)) return at - d; if (at + d < n && has(at + d)) return at + d; } return -1; };
  const paint = () => {
    const i = near((x) => open.has(x));
    if (i < 0 || i === shown) return;
    shown = i;
    c.drawImage(open.get(i)!, 0, 0, w, h);
    opt.onDraw?.();
  };
  const tend = () => {
    if (dead) return;
    for (const [i, bmp] of open) if (Math.abs(i - at) > REACH + 2 && i !== shown) { bmp.close(); open.delete(i); }
    // Decode outwards from the frame that is wanted, two at a time.
    for (let d = 0; d <= REACH && busy.size < 2; d++) for (const i of [at + d, at - d]) {
      const file = files[i];
      if (!file || open.has(i) || busy.has(i) || busy.size >= 2) continue;
      busy.add(i);
      createImageBitmap(file).then((b) => { if (dead) b.close(); else open.set(i, b); }).catch(() => { files[i] = undefined; }).finally(() => { busy.delete(i); if (!dead) { paint(); tend(); } });
    }
    // Nothing close has arrived yet: use whatever has.
    if (!open.size && !busy.size) { const i = near((x) => !!files[x]); if (i >= 0) { busy.add(i); createImageBitmap(files[i]!).then((b) => { open.set(i, b); }).catch(() => {}).finally(() => { busy.delete(i); paint(); }); } }
  };
  const pull = () => {
    if (dead || next >= order.length) return;
    const i = order[next++];
    fetch(src(i)).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => { files[i] = b; if (Math.abs(i - at) <= REACH || !open.size) tend(); }).catch(() => {}).finally(pull);
  };
  return {
    load() { if (!started) { started = true; for (let k = 0; k < 4; k++) pull(); } },
    seek(k) {
      const i = Math.round(Math.min(1, Math.max(0, k)) * (n - 1));
      if (i === at) return;
      at = i;
      paint();
      tend();
    },
    dispose() { dead = true; open.forEach((b) => b.close()); open.clear(); },
  };
}
