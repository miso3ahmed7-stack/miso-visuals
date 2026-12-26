/**
 * One shot passing through five desks, drawn live from scroll: planned, cut, designed, composited, checked.
 * The picture is real: a raw frame of the muscle guide, the graphics separated from the finished edit, and the finished frame.
 */
const INK = "#0b110e", GREEN = "#00a651";
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const io = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const out = (u: number) => 1 - (1 - u) ** 4;
const back = (u: number) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type Box = { x: number; y: number; w: number; h: number };
const NAMES = ["raw", "final", "layers", "matte", "1", "4", "2", "5"] as const;
const LABELS = ["Colour", "Sound", "Captions", "Export"];
/** Where each graphic sits in the finished frame, as fractions of it. */
const TITLE = [0, 0, 1, 0.175], ARROWS = [[0, 0.42, 0.31, 0.17], [0.69, 0.42, 0.31, 0.17]], CARD = [0.68, 0.788, 0.3, 0.176];
const ROWS = [[0, 0.697, 0.42, 0.053], [0, 0.751, 0.42, 0.06], [0, 0.812, 0.42, 0.051], [0, 0.866, 0.42, 0.055]];

export type Film = { draw: (p: number, t: number) => void; resize: () => void };

export function makeFilm(canvas: HTMLCanvasElement): Film {
  const c = canvas.getContext("2d")!;
  const img = Object.fromEntries(NAMES.map((n) => { const i = new Image(); i.src = `/handoff/${n}.webp`; return [n, i]; })) as Record<(typeof NAMES)[number], HTMLImageElement>;
  const font = getComputedStyle(document.body).fontFamily;
  let w = 0, h = 0, dpr = 1, scope: [number, number, number][] = [];
  const resize = () => {
    dpr = Math.min(devicePixelRatio, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  };
  /** The luma waveform is read from the real finished frame. */
  const measure = () => {
    const s = document.createElement("canvas");
    s.width = 84;
    s.height = 46;
    const x = s.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(img.final, 0, 0, 84, 46);
    const d = x.getImageData(0, 0, 84, 46).data;
    scope = Array.from({ length: 84 * 46 }, (_, i) => [(i % 84) / 84, (d[i * 4] * 0.21 + d[i * 4 + 1] * 0.72 + d[i * 4 + 2] * 0.07) / 255, Math.floor(i / 84) / 46]);
  };
  if (img.final.complete && img.final.naturalWidth) measure(); else img.final.onload = measure;

  const pic = (i: HTMLImageElement, b: Box, a = 1) => {
    if (a <= 0.004 || !i.complete || !i.naturalWidth) return;
    c.globalAlpha = a;
    c.drawImage(i, b.x, b.y, b.w, b.h);
    c.globalAlpha = 1;
  };
  /** Draw one piece of the graphics layer at its own place in the frame, moved or scaled. */
  const part = (r: number[], b: Box, a: number, dx = 0, dy = 0, s = 1) => {
    const i = img.layers;
    if (a <= 0.004 || !i.complete || !i.naturalWidth) return;
    const W = i.naturalWidth, H = i.naturalHeight, pw = r[2] * b.w, ph = r[3] * b.h;
    c.globalAlpha = clamp(a);
    c.drawImage(i, r[0] * W, r[1] * H, r[2] * W, r[3] * H, b.x + r[0] * b.w + dx + (pw * (1 - s)) / 2, b.y + r[1] * b.h + dy + (ph * (1 - s)) / 2, pw * s, ph * s);
    c.globalAlpha = 1;
  };
  const line = (x1: number, y1: number, x2: number, y2: number, k: number, color = INK, a = 1, lw = 1) => {
    if (k <= 0 || a <= 0) return;
    c.globalAlpha = a;
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(mix(x1, x2, k), mix(y1, y2, k));
    c.stroke();
    c.globalAlpha = 1;
  };
  const clip = (b: Box, fn: () => void) => { c.save(); c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip(); fn(); c.restore(); };
  const cover = (i: HTMLImageElement, b: Box, a = 1) => clip(b, () => { const s = Math.max(b.w / 9, b.h / 16); pic(i, { x: b.x + b.w / 2 - 4.5 * s, y: b.y + b.h / 2 - 8 * s, w: 9 * s, h: 16 * s }, a); });

  const draw = (p: number, t: number) => {
    const S = (a: number, b: number, e = io) => e(clamp((p - a) / (b - a)));
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const small = w < 560, F = Math.min(h * (small ? 0.88 : 0.8), w * 0.82), hair = small ? 1 : 1.25;
    const size = F * mix(mix(mix(mix(0.62, 0.5, S(0.86, 1.12)), 1, S(1.86, 2.14)), 0.8, S(2.95, 3.2)), 1, S(3.72, 4));
    const aside = S(1.9, 2.14) - S(2.92, 3.15) + S(3.8, 4.06), shift = -w * (small ? 0.2 : 0.17) * aside;
    const f: Box = { w: (size * 9) / 16, h: size, x: w / 2 + shift - (size * 9) / 32, y: (h - size) / 2 };
    const right = f.x + f.w + w * (small ? 0.05 : 0.07), panel = Math.min(w - right - w * 0.03, F * 0.62);

    /* 1. Direction: references settle around the shot, connect, and the frame is planned. 2. Editing: they become the clips beside it. */
    const cut = S(0.86, 1.12), gone = S(1.86, 2.1), cw = (F * 0.5 * 9) / 16;
    if (gone < 1) {
      const trim = S(1.3, 1.46), close = S(1.48, 1.68), gap = mix(cw * 0.34, 5, close);
      const spots = [[-0.37, -0.23], [0.36, -0.29], [0.38, 0.2], [-0.36, 0.27]];
      const pics = [img[1], img[4], img[2], img[5]], order = [-2, 1, 2, -1], wide = [1.15, 0.72, 0.9, 1.05];
      const half = wide.map((k) => cw * mix(1.3, k, trim));
      pics.forEach((im, i) => {
        const inn = S(0.02 + i * 0.07, 0.34 + i * 0.07, out), n = order[i];
        const bh = F * 0.3, bw = (bh * 9) / 16, drift = Math.sin(t / 2400 + i * 1.7) * 5 * (1 - cut);
        const near = half[n < 0 ? 3 : 1], sx = Math.sign(n) * (cw / 2 + gap + (Math.abs(n) === 1 ? near / 2 : near + gap + half[i] / 2));
        const b: Box = { w: mix(bw, half[i], cut), h: mix(bh, F * 0.5, cut), x: 0, y: 0 };
        b.x = mix(w * spots[i][0], sx, cut) + w / 2 - b.w / 2 + Math.sign(n) * gone * w * 0.7;
        b.y = h / 2 + mix(h * spots[i][1] + drift, 0, cut) - b.h / 2;
        const link = S(0.34, 0.6) * (1 - S(0.78, 0.9));
        if (link > 0) line(b.x + b.w / 2, b.y + b.h / 2, w / 2, h / 2, link, INK, 0.28 * link, hair);
        const open = b.h * (1 - inn);
        clip({ ...b, y: b.y + open, h: b.h - open }, () => cover(im, b));
      });
    }

    /* The shot itself */
    const blown = S(3.05, 3.34) - S(3.66, 3.92), done = S(3.56, 3.92);
    const layer = (i: number, fn: () => void) => {
      c.save();
      const cx = f.x + f.w / 2, cy = f.y + f.h / 2, d = (i - 1.5) * blown;
      c.translate(cx + d * w * (small ? 0.19 : 0.2), cy + d * h * -0.03);
      c.transform(1 - 0.42 * blown, -0.2 * blown, 0, 1, 0, 0);
      c.translate(-cx, -cy);
      fn();
      if (blown > 0) { c.globalAlpha = blown * 0.75; c.strokeStyle = INK; c.lineWidth = hair; c.strokeRect(f.x, f.y, f.w, f.h); c.globalAlpha = 1; }
      c.restore();
    };
    layer(0, () => {
      pic(img.raw, f);
      const track = S(3.12, 3.4) - S(3.62, 3.8);
      if (track > 0) [[0.2, 0.2], [0.8, 0.24], [0.14, 0.55], [0.86, 0.6], [0.3, 0.9], [0.72, 0.92]].forEach(([x, y]) => {
        const X = f.x + x * f.w, Y = f.y + y * f.h, r = 7 * track;
        line(X - r, Y, X + r, Y, 1, "#1fff7a", track, 1.5);
        line(X, Y - r, X, Y + r, 1, "#1fff7a", track, 1.5);
      });
    });
    if (blown > 0) layer(1, () => { c.globalAlpha = blown * 0.55; c.fillStyle = "#fff"; c.fillRect(f.x, f.y, f.w, f.h); pic(img.matte, f, blown); });
    if (p > 2.05) layer(2, () => {
      if (blown > 0) { c.globalAlpha = blown * 0.94; c.fillStyle = "#171d1a"; c.fillRect(f.x, f.y, f.w, f.h); c.globalAlpha = 1; }
      // The title drops in on the curve drawn beside it, leaving its last positions behind.
      const u = clamp((p - 2.2) / 0.34), y = (k: number) => -(1 - back(k)) * f.h * 0.3;
      if (u > 0 && u < 1) for (const g of [0.05, 0.1, 0.15]) if (u > g) part(TITLE, f, 0.16, 0, y(u - g));
      part(TITLE, f, clamp(u * 5), 0, y(u));
      ARROWS.forEach((r, i) => { const k = S(2.42 + i * 0.05, 2.66 + i * 0.05, out); if (k > 0) clip({ x: f.x + r[0] * f.w, y: f.y + (r[1] + r[3] * (1 - k)) * f.h, w: r[2] * f.w, h: r[3] * f.h * k }, () => part(r, f, 1)); });
      ROWS.forEach((r, i) => { const k = S(2.46 + i * 0.05, 2.7 + i * 0.05, out); part(r, f, k, -(1 - k) * f.w * 0.3); });
      const k = clamp((p - 2.62) / 0.2);
      part(CARD, f, clamp(k * 4), 0, 0, k > 0 ? mix(0.4, 1, back(k)) : 0);
    });
    if (blown > 0) layer(3, () => pic(img.final, f, S(3.1, 3.3)));
    pic(img.final, f, done);

    /* Direction marks: thirds, focus circle, palette */
    const plan = 1 - S(0.8, 0.94);
    if (plan > 0) {
      for (const k of [1 / 3, 2 / 3]) {
        line(f.x + f.w * k, f.y, f.x + f.w * k, f.y + f.h, S(0.2, 0.5), "#fff", 0.75 * plan, hair);
        line(f.x, f.y + f.h * k, f.x + f.w, f.y + f.h * k, S(0.26, 0.56), "#fff", 0.75 * plan, hair);
      }
      c.globalAlpha = plan;
      c.strokeStyle = "#1fff7a";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(f.x + f.w / 2, f.y + f.h * 0.27, f.w * 0.3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * S(0.36, 0.7));
      c.stroke();
      ["#4a5161", "#7b2bd1", "#f4d24a", "#c4122f", "#f5f8f5"].forEach((q, i) => {
        const k = S(0.48 + i * 0.04, 0.68 + i * 0.04, out), r = f.w * 0.16;
        c.fillStyle = q;
        c.fillRect(f.x + i * f.w * 0.21, f.y + f.h + 12, r, r * k);
      });
      c.globalAlpha = 1;
    }

    /* Timeline: ruler, playhead, waveform */
    const tl = cut * (1 - gone);
    if (tl > 0.01) {
      const top = h / 2 - F * 0.25, base = h / 2 + F * 0.25, L = w * 0.03, W = w * 0.94, head = L + W * clamp((p - 1.12) / 0.72);
      for (let i = 0; i <= 60; i++) { const x = L + (W * i) / 60, k = i % 5 ? 6 : 13; line(x, top - 14, x, top - 14 - k, 1, INK, tl * (i % 5 ? 0.35 : 0.8), hair); }
      const n = Math.floor(W / 6);
      for (let i = 0; i < n; i++) {
        const x = L + i * 6, live = 1 + 0.12 * Math.sin(t / 160 + i), a = Math.abs(Math.sin(i * 0.31) * Math.cos(i * 0.083 + 1)) * F * 0.075 * live + 2;
        c.globalAlpha = tl * (x < head ? 1 : 0.2);
        c.fillStyle = x < head ? GREEN : INK;
        c.fillRect(x, base + 14 + F * 0.08 - a, 3, a * 2);
      }
      const razor = clamp((p - 1.14) / 0.14);
      if (razor > 0 && razor < 1) for (const s of [-1, 1]) line(w / 2 + (s * cw) / 2, top - 30, w / 2 + (s * cw) / 2, base + 10, razor, GREEN, Math.sin(razor * Math.PI), 2);
      c.globalAlpha = tl;
      c.fillStyle = INK;
      c.fillRect(head - 1, top - 34, 2, base - top + 48 + F * 0.16);
      c.beginPath();
      c.moveTo(head - 8, top - 40); c.lineTo(head + 8, top - 40); c.lineTo(head + 8, top - 32); c.lineTo(head, top - 23); c.lineTo(head - 8, top - 32);
      c.fill();
      c.globalAlpha = 1;
    }

    /* Motion: the curve everything above is moving on */
    const graph = S(2.04, 2.2) * (1 - S(2.86, 3));
    if (graph > 0) {
      const g: Box = { x: right, y: h / 2 - panel * 0.42, w: panel, h: panel * 0.84 }, X = (k: number) => g.x + g.w * k, Y = (k: number) => g.y + g.h * (1 - k * 0.72);
      line(g.x, g.y + g.h, g.x + g.w, g.y + g.h, graph, INK, 0.9, hair);
      line(g.x, g.y + g.h, g.x, g.y - 6, graph, INK, 0.9, hair);
      line(g.x, Y(1), g.x + g.w, Y(1), graph, INK, 0.2, hair);
      const run = clamp((p - 2.2) / 0.62);
      for (const [n, a] of [[1, 0.2], [run, 1]] as const) {
        c.globalAlpha = graph * a;
        c.strokeStyle = a === 1 ? GREEN : INK;
        c.lineWidth = a === 1 ? 3 : hair;
        c.beginPath();
        for (let i = 0; i <= 60 * n; i++) c.lineTo(X(i / 60), Y(back(i / 60)));
        c.stroke();
      }
      const keys: [number, number, number][] = [[0, 0, 0.28], [1, 1, -0.42]];
      for (const [x, y, d] of keys) {
        line(X(x), Y(y), X(x + d), Y(y + (x ? 0 : 0.42)), graph, INK, 0.7, hair);
        c.fillStyle = INK;
        c.beginPath(); c.arc(X(x + d * graph), Y(y + (x ? 0 : 0.42 * graph)), 3.5, 0, 7); c.fill();
        c.save(); c.translate(X(x), Y(y)); c.rotate(Math.PI / 4); c.fillRect(-5, -5, 10, 10); c.restore();
      }
      c.globalAlpha = graph;
      c.fillStyle = GREEN;
      c.beginPath(); c.arc(X(run), Y(back(run)), 7, 0, 7); c.fill();
      c.globalAlpha = 1;
    }

    /* Quality: safe areas, a pass down the frame, its waveform, four checks, approval */
    if (p > 3.95) {
      const q = S(4.02, 4.3), pass = clamp((p - 4.12) / 0.5), sy = f.y + f.h * pass;
      for (const m of [0.05, 0.1]) { c.globalAlpha = 0.8 * q * (1 - S(4.74, 4.88)); c.strokeStyle = "#fff"; c.lineWidth = hair; const iw = f.w * m, ih = f.h * m; c.setLineDash([f.w * 0.1 * q, f.w * 0.05]); c.strokeRect(f.x + iw, f.y + ih, f.w - iw * 2, f.h - ih * 2); c.setLineDash([]); }
      if (pass > 0 && pass < 1) { const g = c.createLinearGradient(0, sy - f.h * 0.14, 0, sy); g.addColorStop(0, "rgba(31,255,122,0)"); g.addColorStop(1, "rgba(31,255,122,.34)"); c.globalAlpha = 1; c.fillStyle = g; clip(f, () => c.fillRect(f.x, sy - f.h * 0.14, f.w, f.h * 0.14)); line(f.x - 12, sy, f.x + f.w + 12, sy, 1, GREEN, 1, 2); }
      const gh = panel * 0.62, gy = h / 2 - (gh + panel * 0.62) / 2, row = Math.min(38, panel * 0.155);
      for (const k of [0, 0.5, 1]) line(right, gy + gh * k, right + panel, gy + gh * k, q, INK, 0.22, hair);
      c.fillStyle = GREEN;
      for (const [x, y, z] of scope) if (z < pass) { c.globalAlpha = 0.5; c.fillRect(right + x * panel, gy + gh * (1 - y), 1.6, 1.6); }
      c.textBaseline = "middle";
      c.font = `500 ${Math.max(14, Math.min(20, panel * 0.075))}px ${font}`;
      LABELS.forEach((l, i) => {
        const y = gy + gh + panel * 0.1 + row * (i + 0.5), k = S(4.24 + i * 0.12, 4.36 + i * 0.12, out), r = row * 0.29;
        c.globalAlpha = q;
        c.strokeStyle = k > 0 ? GREEN : INK;
        c.lineWidth = hair;
        c.beginPath(); c.arc(right + r, y, r, 0, 7);
        if (k > 0) { c.fillStyle = GREEN; c.globalAlpha = k; c.fill(); c.globalAlpha = q; } else c.stroke();
        if (k > 0) { c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.moveTo(right + r * 0.55, y); c.lineTo(right + r * 0.9, y + r * 0.36); if (k > 0.4) c.lineTo(right + r * 0.9 + r * 0.6 * clamp((k - 0.4) / 0.6), y + r * 0.36 - r * 0.76 * clamp((k - 0.4) / 0.6)); c.stroke(); }
        c.fillStyle = INK;
        c.globalAlpha = q * mix(0.5, 1, k);
        c.fillText(l, right + r * 2 + 12, y + 1);
      });
      c.globalAlpha = 1;
      const ok = S(4.74, 4.94);
      if (ok > 0) { c.strokeStyle = "#1fff7a"; c.lineWidth = 5; c.setLineDash([(f.w + f.h) * 2 * ok, 9999]); c.strokeRect(f.x - 2.5, f.y - 2.5, f.w + 5, f.h + 5); c.setLineDash([]); }
    }
  };
  resize();
  return { draw, resize };
}
