import { DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, BoxGeometry, PlaneGeometry } from "three";
import type { Space } from "./space";

/**
 * One shot passing through five desks, driven by scroll: planned, cut, designed, composited, checked. Pictures live in
 * 3D and arrive from the sides and from above; the marks an editor would draw on them are 2D, on the same pixels.
 * At the end the camera flies into the finished frame.
 * The picture is real: a raw frame of the muscle guide, the graphics separated from the finished edit, and the finished frame.
 */
const INK = "#0b110e", GREEN = "#00a651";
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const io = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const out = (u: number) => 1 - (1 - u) ** 4;
const back = (u: number) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type Box = { x: number; y: number; w: number; h: number };
const LABELS = ["Colour", "Sound", "Captions", "Export"];
/** Where each graphic sits in the finished frame, as fractions of it. */
const TITLE = [0, 0, 1, 0.175], ARROWS = [[0, 0.42, 0.31, 0.17], [0.69, 0.42, 0.31, 0.17]], CARD = [0.68, 0.788, 0.3, 0.176];
const ROWS = [[0, 0.697, 0.42, 0.053], [0, 0.751, 0.42, 0.06], [0, 0.812, 0.42, 0.051], [0, 0.866, 0.42, 0.055]];

export type Film = { /** 0–5 are the desks, 5–6 the dive. */ draw: (p: number, t: number) => void; resize: () => void };

export function makeFilm(canvas: HTMLCanvasElement, host: HTMLElement, space: Space): Film {
  const c = canvas.getContext("2d")!;
  const room = space.room(true), SHADE = "#0b110e", url = (n: string) => `/handoff/${n}.webp`;
  const refs = ["1", "4", "2", "5"].map((n) => space.pic(room.world, space.picture(url(n)), SHADE));
  const shot = new Group();
  room.world.add(shot);
  const raw = space.pic(shot, space.picture(url("raw")), SHADE), final = space.pic(shot, space.picture(url("final")), SHADE);
  const glass = space.pic(shot, null, SHADE, "#f4f8f5"), ink = space.pic(shot, null, SHADE, "#171d1a");
  const flat = (map: ReturnType<Space["picture"]>, uv?: number[]) => {
    const g = new PlaneGeometry(1, 1);
    if (uv) { const [x, y, a, b] = uv, q = g.attributes.uv; q.setXY(0, x, 1 - y); q.setXY(1, x + a, 1 - y); q.setXY(2, x, 1 - y - b); q.setXY(3, x + a, 1 - y - b); }
    const m = new Mesh(g, new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide }));
    m.visible = false;
    shot.add(m);
    return m;
  };
  const matte = flat(space.picture(url("matte"))), art = space.picture(url("layers"));
  const title = flat(art, TITLE), arrows = ARROWS.map((q) => flat(art, q)), rows = ROWS.map((q) => flat(art, q)), card = flat(art, CARD);
  /** Put a graphic at its own place in the frame, offset by fractions of the frame, at a depth, turned. */
  const place = (m: Mesh, q: number[], f: Box, z: number, a: number, dx = 0, dy = 0, rx = 0, ry = 0, rz = 0, k = 1) => {
    m.visible = a > 0.004;
    m.position.set((q[0] + q[2] / 2 - 0.5 + dx) * f.w, (0.5 - q[1] - q[3] / 2 + dy) * f.h, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(q[2] * f.w * k, q[3] * f.h * k, 1);
    (m.material as MeshBasicMaterial).opacity = clamp(a);
  };
  const cross = new MeshStandardMaterial({ color: "#1fff7a", emissive: "#1fff7a", emissiveIntensity: 0.8, transparent: true });
  const marks = [[0.2, 0.2], [0.8, 0.24], [0.14, 0.55], [0.86, 0.6], [0.3, 0.9], [0.72, 0.92]].map(([x, y]) => {
    const g = new Group();
    g.add(new Mesh(new BoxGeometry(1, 0.1, 0.1), cross), new Mesh(new BoxGeometry(0.1, 1, 0.1), cross));
    g.visible = false;
    shot.add(g);
    return { g, x, y };
  });
  const photo = new Image();
  const font = getComputedStyle(document.body).fontFamily;
  let w = 0, h = 0, ox = 0, oy = 0, dpr = 1, scope: [number, number, number][] = [];
  const resize = () => {
    dpr = Math.min(devicePixelRatio, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ox = canvas.offsetLeft;
    oy = canvas.offsetTop;
  };
  /** The luma waveform is read from the real finished frame. */
  const measure = () => {
    const s = document.createElement("canvas");
    s.width = 84;
    s.height = 46;
    const x = s.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(photo, 0, 0, 84, 46);
    const d = x.getImageData(0, 0, 84, 46).data;
    scope = Array.from({ length: 84 * 46 }, (_, i) => [(i % 84) / 84, (d[i * 4] * 0.21 + d[i * 4 + 1] * 0.72 + d[i * 4 + 2] * 0.07) / 255, Math.floor(i / 84) / 46]);
  };
  photo.onload = measure;
  photo.src = url("final");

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
  const draw = (at: number, t: number) => {
    space.attach(host);
    const p = Math.min(at, 4.999), dive = clamp(at - 5), [W, H] = space.size(), D = space.depth();
    const X = (x: number) => ox + x - W / 2, Y = (y: number) => H / 2 - oy - y;
    const S = (a: number, b: number, e = io) => e(clamp((p - a) / (b - a)));
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const small = w < 560, F = Math.min(h * (small ? 0.88 : 0.8), w * 0.82), hair = small ? 1 : 1.25;
    const size = F * mix(mix(mix(mix(0.62, 0.44, S(0.86, 1.12)), 1, S(1.86, 2.14)), 0.74, S(2.95, 3.2)), 1, S(3.72, 4));
    const aside = S(1.9, 2.14) - S(2.92, 3.15) + S(3.8, 4.06), shift = -w * (small ? 0.2 : 0.17) * aside;
    const f: Box = { w: (size * 9) / 16, h: size, x: w / 2 + shift - (size * 9) / 32, y: (h - size) / 2 };
    const right = f.x + f.w + w * (small ? 0.05 : 0.07), panel = Math.min(w - right - w * 0.03, F * 0.62);

    /* 1. Direction: references settle around the shot, connect, and the frame is planned. 2. Editing: they become the clips beside it. */
    const cut = S(0.86, 1.12), gone = S(1.86, 2.1), cw = (F * 0.44 * 9) / 16;
    if (gone < 1) {
      const trim = S(1.3, 1.46), close = S(1.48, 1.68), gap = mix(cw * 0.34, 5, close);
      const spots = [[-0.35, -0.23], [0.34, -0.28], [0.34, 0.2], [-0.33, 0.27]];
      const order = [-2, 1, 2, -1], wide = [1.15, 0.72, 0.9, 1.05];
      const half = wide.map((k, i) => cw * mix(Math.abs(order[i]) === 1 ? 1.3 : k, k, trim));
      refs.forEach((ref, i) => {
        // One from each side and two from above; then they hang, tilted, around the shot; then they lie flat as clips.
        const inn = S(-0.12 + i * 0.08, 0.36 + i * 0.08, out), n = order[i], off = 1 - inn, side = [-1, 0, 1, 0][i], from = [0, 1, 0, 1][i];
        const bh = F * 0.32, sway = Math.sin(t / 2100 + i * 1.7) * (1 - cut);
        const near = half[n < 0 ? 3 : 1], sx = Math.sign(n) * (cw / 2 + gap + (Math.abs(n) === 1 ? near / 2 : near + gap + half[i] / 2));
        const x = mix(w * spots[i][0], sx, cut) + w / 2, y = h / 2 + mix(h * spots[i][1], 0, cut), high = mix(bh, F * 0.44, cut);
        const z = mix([70, -140, 40, -60][i], 0, cut) * (F / 520) - gone * H * 1.3 - off * H * 0.4;
        const px = X(x) + side * off * W * 0.8 + Math.sign(n) * gone * W * 0.42, py = Y(y) + from * off * H * 1.1 + sway * 6;
        ref.set({
          x: px, y: py, z, h: high, wide: mix(1, half[i] / cw, cut), glow: 0.34 * (1 - cut * 0.5),
          ry: Math.sign(spots[i][0]) * -0.42 * (1 - cut) + side * off * -1.5 + sway * 0.05 - Math.sign(n) * gone * 1.1, rx: from * off * 1.5 + sway * 0.03, rz: off * (i % 2 ? 0.3 : -0.3),
          a: clamp(inn * 6) * (1 - S(1.98, 2.1)),
        });
        const link = S(0.34, 0.6) * (1 - S(0.78, 0.9)), seen = D / (D - z);
        if (link > 0) line(px * seen + W / 2 - ox, H / 2 - py * seen - oy, w / 2, h / 2, link, INK, 0.28 * link, hair);
      });
    } else refs.forEach((ref) => ref.set({ x: 0, y: 0, h: 1, a: 0 }));

    /* The shot itself, and the layers it is made of */
    const blown = S(3.05, 3.4) - S(3.62, 3.94), lean = S(2.04, 2.3) - S(2.88, 3.08);
    const q = io(clamp(dive / 0.92)), gapz = f.w * 0.74 * blown, tall = f.h;
    // The dive aims at the dark of the shirt, so entering the picture is also the way into the next dark room.
    shot.position.set(mix(X(f.x + f.w / 2), 0, clamp(q * 1.6)), mix(Y(f.y + f.h / 2), -0.18 * tall, clamp(q * 1.6)), q * D * 0.982);
    shot.rotation.set(0.1 * blown + 0.05 * lean, 0.82 * blown - 0.3 * lean + Math.sin(t / 1900) * 0.035 * (lean + blown), 0);
    const u = clamp((p - 2.2) / 0.34), early = 1 - S(2.0, 2.05);
    raw.set({ x: 0, y: 0, z: -1.5 * gapz, h: tall, a: p > 3.96 ? 0 : 1, glow: 0.4 });
    const track = S(3.14, 3.42) - S(3.6, 3.74);
    cross.opacity = track;
    marks.forEach(({ g, x, y }) => { g.visible = track > 0.01; g.position.set((x - 0.5) * f.w, (0.5 - y) * tall, -1.5 * gapz + 6); g.scale.setScalar(f.w * 0.06 * (0.4 + 0.6 * track)); g.rotation.z = (1 - track) * 2; });
    // Matte slides in from the side, the graphics' pane rises, the finished grade comes down from above.
    const side = 1 - S(3.02, 3.3, out), drop = 1 - S(3.1, 3.42, out), open = blown > 0.001 && p < 3.94;
    glass.set({ x: -side * W * 0.7, y: 0, z: -0.5 * gapz - 1, h: tall, a: open ? 0.66 * clamp(blown * 2) : 0, glow: 0.3 });
    place(matte, [0, 0, 1, 1], f, -0.5 * gapz + 2, open ? clamp(blown * 2) : 0, (-side * W * 0.7) / f.w);
    ink.set({ x: 0, y: -(1 - clamp(blown * 1.4)) * tall * 0.2, z: 0.5 * gapz, h: tall, a: open ? 0.93 * clamp(blown * 1.6 - 0.2) : 0, glow: 0.3 });
    const float = mix(tall * 0.05, 0.5 * gapz + tall * 0.03, blown), keep = (1 - early) * (1 - S(3.86, 3.95));
    const fall = back(u);
    place(title, TITLE, f, float + (1 - fall) * tall * 0.9, clamp(u * 5) * keep, 0, (1 - fall) * 0.55, (1 - fall) * -1.1);
    arrows.forEach((m, i) => { const k = S(2.4 + i * 0.05, 2.68 + i * 0.05, out), d = i ? 1 : -1; place(m, ARROWS[i], f, float + (1 - k) * tall * 0.4, clamp(k * 3) * keep, d * (1 - k) * 1.3, 0, 0, d * (1 - k) * -1.4); });
    rows.forEach((m, i) => { const k = S(2.46 + i * 0.05, 2.74 + i * 0.05, out); place(m, ROWS[i], f, float * mix(0.7, 1, blown), k * keep, -(1 - k) * 0.7, 0, 0, (1 - k) * 1.3); });
    const ck = clamp((p - 2.6) / 0.24);
    place(card, CARD, f, float * mix(1.3, 1.02, blown) + (1 - ck) * tall * 0.3, clamp(ck * 4) * keep, 0, 0, 0, (1 - out(ck)) * Math.PI, 0, ck > 0 ? mix(0.4, 1, back(ck)) : 0.01);
    final.set({ x: 0, y: open ? drop * H * 1.05 : 0, z: 1.5 * gapz + 3, h: tall, a: p > 3.1 ? 1 : 0, glow: 0.42, rx: open ? drop * -1.2 : 0 });
    room.tools(t, at * 0.17, dive ** 1.6);
    space.render(room, t);
    host.style.setProperty("--dive", dive.toFixed(3));
    if (dive > 0.01) return;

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
      const top = h / 2 - F * 0.22, base = h / 2 + F * 0.22, L = w * 0.03, W = w * 0.94, head = L + W * clamp((p - 1.12) / 0.72);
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
