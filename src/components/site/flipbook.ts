/**
 * Film under the finger: a run of still frames, shown by position. Files are kept compressed; only the few frames around
 * the current one are decoded, off the main thread. Between two frames both are shown, so a slow scroll glides rather than steps.
 */
export type Flipbook = { seek: (k: number) => void; load: () => void; dispose: () => void };

export function makeFlipbook(canvas: HTMLCanvasElement, opt: { n: number; w: number; h: number; src: (i: number) => string; onDraw?: () => void }): Flipbook {
  const { n, w, h, src } = opt, c = canvas.getContext("2d", { alpha: false })!, REACH = 2;
  const files: (Blob | undefined)[] = [], open = new Map<number, ImageBitmap>(), busy = new Set<number>();
  let at = 0, pos = 0, went = 0, shown = "", started = false, dead = false, next = 0;
  canvas.width = w;
  canvas.height = h;
  // Every eighth frame first, then the ones between: an early scroll is coarse, never blank.
  const order = [8, 4, 2, 1].flatMap((s) => Array.from({ length: n }, (_, i) => i).filter((i) => i % s === 0 && (s === 8 || i % (s * 2) !== 0)));
  const near = (has: (i: number) => boolean) => { for (let d = 0; d < n; d++) { if (at - d >= 0 && has(at - d)) return at - d; if (at + d < n && has(at + d)) return at + d; } return -1; };
  const paint = () => {
    const a = Math.floor(pos), b = Math.min(n - 1, a + 1), k = Math.round((pos - a) * 12) / 12;
    const pair = open.has(a) && open.has(b), i = pair ? a : near((x) => open.has(x)), id = pair ? `${a}+${k}` : String(i);
    if (i < 0 || id === shown) return;
    shown = id;
    c.globalAlpha = 1;
    c.drawImage(open.get(i)!, 0, 0, w, h);
    if (pair && k > 0) { c.globalAlpha = k; c.drawImage(open.get(b)!, 0, 0, w, h); }
    opt.onDraw?.();
  };
  const tend = () => {
    if (dead) return;
    for (const [i, bmp] of open) if (Math.abs(i - at) > REACH + 1 && open.size > 1) { bmp.close(); open.delete(i); }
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
      const p = Math.min(1, Math.max(0, k)) * (n - 1), still = Math.abs(p - went) < 0.012;
      went = p;
      pos = still ? Math.round(p) : p; // at rest it is always one clean frame
      const i = Math.round(pos);
      paint();
      if (i === at) return;
      at = i;
      tend();
    },
    dispose() { dead = true; open.forEach((b) => b.close()); open.clear(); },
  };
}
