"use client";
import { useRef } from "react";
import { makeClip, type Clip } from "./clip";
import { AIR, makeStage, picture, strike, tube, type Box, type Light, type Stage, type Tex } from "./gl";
import { backdrop, type Backdrop } from "./set";
import { clamp, damp, gsap, isPhone, MOTION_OK, ScrollTrigger, tilt, useGSAP, viewHeight, whenIdle } from "./motion";

/** The reel on each desk's screen, and the parts of a real edit the motion desk puts on. */
const REELS = ["coach", "safer-lifts", "chest", "shoulders", "full-body"], PARTS = ["/shot/title.webp", "/shot/card.webp"];
const GREEN: Light["color"] = [0.25, 1, 0.58], WHITE: Light["color"] = [0.9, 1, 0.95];
const ease = (k: number) => { const x = clamp(k); return x * x * (3 - 2 * x); };
const back = (k: number) => { const x = clamp(k) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; };

/**
 * Five desks in a dark studio, one screen each, and a camera that travels from one to the next as the page is scrolled.
 * Each desk does its own work on the reel that plays there: references, the cut, graphics, layers, and a real scope.
 * `go` is called with the desk in front and how far the run has come.
 */
export default function Desks({ go }: { go: (front: number, at: number) => void }) {
  const plate = useRef<HTMLCanvasElement>(null);
  const tell = useRef(go);
  tell.current = go;
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const canvas = plate.current!, set = canvas.closest<HTMLElement>(".desk")!, pin = canvas.closest<HTMLElement>(".pin")!, n = REELS.length;
      let studio: Backdrop | null = null, gl: Stage | null = null, live = false, asked = false, gone = false, at = 0, t = 0, g = 0, ex = 0, ey = 0, was = -1;
      const clips: (Clip | null)[] = REELS.map(() => null), parts: Tex[] = [], since = REELS.map(() => 0), mouse = { x: 0, y: 0 };
      const size = { W: 1, H: 1, w: 1, h: 1, x: 0, y: 0, P: 1200, phone: false };
      const measure = () => {
        const W = pin.clientWidth, H = viewHeight(), phone = isPhone(), flat = W > H && H < 480, h = phone && !flat ? Math.min(H * 0.5, W * 1.1) : Math.min(H * 0.66, W * 0.5);
        Object.assign(size, { W, H, h, w: (h * 9) / 16, x: W * (phone && !flat ? 0.5 : 0.67), y: phone && !flat ? 92 + h / 2 : H * 0.49, P: phone ? 1000 : 1500, phone });
        gl?.size();
      };
      const ready = (i: number) => (i < 0 || i >= n ? null : (clips[i] ??= gl ? makeClip(gl, pin, { film: `/videos/${REELS[i]}-pair.mp4`, still: `/videos/${REELS[i]}-pair.webp`, pair: true }, () => {}) : null));
      const build = () => {
        if (asked || gone) return;
        asked = true;
        gl = makeStage(canvas, () => { gl = null; });
        if (!gl) return;
        measure();
        studio = backdrop(gl, "hall");
        REELS.forEach((_, i) => ready(i));
        PARTS.forEach((src, i) => { const tex = (parts[i] = gl!.tex()); picture(src).then((b) => { if (gl?.alive) gl.fill(tex, b, b.width, b.height); b.close(); }).catch(() => {}); });
      };
      const paint = (ms: number) => {
        if (!gl) return;
        const { w, h, P, x, y, phone } = size, now = performance.now();
        const a0 = Math.floor(at), f = at - a0, cur = Math.min(n - 1, a0 + (f < 0.5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2)), front = Math.round(cur), off = cur - front, calm = 1 - ease(Math.abs(off) * 2.6);
        // The desks stand in a zigzag; the camera swings round each one and pulls back on its way to the next.
        const pitch = w * (phone ? 2.1 : 2.25), side = (i: number) => (i % 2 ? 1 : -1), depth = (i: number) => (i % 2 ? -w * 0.9 : 0);
        const mix = (v: (i: number) => number) => v(Math.floor(cur)) * (1 - (cur % 1)) + v(Math.min(n - 1, Math.floor(cur) + 1)) * (cur % 1);
        const th = mix((i) => side(i) * 0.24) * (1 - calm * 0.35) + Math.sin(t * 0.42) * 0.045 + mouse.x * 0.05, cx = cur * pitch, cz = mix(depth) + (1 - calm) * w * 1.15 + (1 - g) * w * 4.5, C = Math.cos(th), S = Math.sin(th);
        ex = x + mouse.x * 14;
        ey = y + mouse.y * 10;
        const see = (X: number, Y: number, Z: number) => { const dx = X - cx, dz = Z - cz, vx = dx * C + dz * S, vz = -dx * S + dz * C; return { x: x + vx, y: y + Y, z: vz, sx: ex + ((x + vx - ex) * P) / (P - vz), sy: ey + ((y + Y - ey) * P) / (P - vz), k: P / (P - vz) }; };
        const q = (X: number, Y: number, Z: number, ry: number, qw: number, qh: number, tex: Tex, box: Box, o: { shade?: number; alpha?: number; radius?: number; edge?: number; mirror?: number; plain?: boolean } = {}) => {
          const p = see(X, Y, Z);
          if (p.z > P * 0.8 || !tex?.w) return;
          gl!.draw({ x: p.x, y: p.y, z: p.z, ry: ry + th, w: qw, h: qh, lens: P, eye: [ex, ey], raw: tex, fin: tex, rawBox: box, finBox: box, cut: -9, radius: 7, ...o });
        };
        const rod = (a: [number, number, number], b: [number, number, number], color: Light["color"], power: number, thick = 20) => { const p = see(...a), r = see(...b); return tube(p.sx, p.sy, r.sx, r.sy, color, power, thick); };
        const face = (i: number) => side(i) * -0.24, X = (i: number) => i * pitch, clip = clips[front], box = clip?.boxes(w / h), lit = clamp(g * 1.6 - 0.5), T = since[front];
        gl.begin(now, ms, {
          lights: [
            { kind: "beam", x: x - w * 0.95, y: y - h * 0.95, w: w * 1.8, h: h * 1.8, turn: -0.32 + Math.sin(t * 0.31) * 0.06, color: [1, 0.8, 0.54], power: AIR.beam * 0.5 * strike(lit, 0, 3) },
            { kind: "beam", x: x + w * 0.95, y: y - h * 0.95, w: w * 1.8, h: h * 1.8, turn: 0.32 + Math.sin(t * 0.27 + 1) * 0.06, color: [0.4, 1, 0.74], power: AIR.beam * 0.5 * strike(lit, 1, 3) },
            { kind: "pool", x, y: y + h * 0.58, w: w * 4, h: h * 0.3, color: [0.4, 1, 0.7], power: AIR.pool * 0.5 * lit },
          ],
          spill: clip && box ? [{ tex: clip.tex, box: box[1], x, y, w, h, power: AIR.spill * lit * calm }, { tex: clip.tex, box: box[1], x, y: y + h * 0.57, w: w * 1.3, h: h * 0.04, power: AIR.spill * 0.7 * lit * calm, grow: 0.8 }] : [],
        });
        // The studio slides by behind the desks, slower than they do.
        studio?.draw(x - (cur - (n - 1) / 2) * w * 0.34 - th * w * 0.5 - (phone ? 0 : w * 0.3), y, h, strike(lit, 1, 2) * 0.9, phone ? 1.2 : 1.16);
        gl.pour();
        const order = REELS.map((_, i) => ({ i, z: see(X(i), 0, depth(i)).z })).sort((a, b) => a.z - b.z), lines: Light[] = [];
        for (const { i } of order) {
          const c = clips[i], d = Math.abs(i - cur);
          if (!c?.tex.w || d > 2.6 || (i < cur && !phone && d > 0.65)) continue;
          const [raw, fin] = c.boxes(w / h), on = i === front ? calm : 0, /* On a wide view the list stands where the desks already passed would be, so those dissolve. */ alpha = i < cur && !phone ? clamp(1.25 - d * 1.9) : 1, shade = lit * (1 - 0.72 * clamp(d)), Z = depth(i), nx = Math.sin(face(i)), nz = Math.cos(face(i)), rx = Math.cos(face(i)), rz = -Math.sin(face(i));
          /** A point on this desk: across the screen, down, and out of it. */
          const P3 = (u: number, v: number, o: number): [number, number, number] => [X(i) + u * rx + o * nx, v, Z + u * rz + o * nz];
          const put = (u: number, v: number, o: number, qw: number, qh: number, tex: Tex, b: Box, opt: Parameters<typeof q>[8] = {}, turn = 0) => q(...P3(u, v, o), face(i) + turn, qw, qh, tex, b, opt);
          // Motion and effects start from the raw take; the others show the finished piece.
          const split = i === 3 ? ease(on * clamp(T / 1.2)) : 0, base = i === 2 ? raw : fin, floor = see(...P3(0, h / 2, 0));
          gl.light([{ kind: "ring", x: floor.sx, y: floor.sy + 6, w: w * 1.9 * floor.k, h: w * 0.3 * floor.k, color: GREEN, power: AIR.ring * (0.22 + 0.55 * on) * lit * (i < cur && !phone ? clamp(1 - d * 1.5) : 1 - clamp(d - 1)) }]);
          put(0, h + 8, 0, w, h, c.tex, base, { shade, alpha, mirror: 0.55, plain: i !== front });
          // the screen is a slab
          const m = Math.sign(face(i) + th), deep = w * 0.07;
          if (Math.abs(face(i) + th) > 0.05) q(...P3((-m * w) / 2, 0, -deep / 2), face(i) - Math.PI / 2, deep, h, c.tex, [base[0] + (m > 0 ? 0 : base[2] * 0.97), base[1], base[2] * 0.03, base[3]], { shade: shade * 0.5, alpha, radius: 0, edge: 0.3 * shade });
          if (i === 3 && split > 0.01) {
            // VFX: the take, and the finished layer lifted off it, with the cut running between them
            const k = 0.5 + 0.46 * Math.sin(T * 0.9 - 1.3), lift = w * 0.42 * split, sh = (w * 0.2) * split;
            put(-sh, 0, -lift, w, h, c.tex, raw, { shade: shade * 0.8, edge: 0.12 });
            for (const s of [-1, 1]) lines.push(...[-1, 1].map((v) => rod(P3(-sh + (s * w) / 2, (v * h) / 2, -lift), P3(sh + (s * w) / 2, (v * h) / 2, lift), GREEN, 0.34 * split * on, 14)));
            put(sh, 0, lift, w, h, c.tex, raw, { shade, alpha: 0.16 + 0.84 * (1 - split), edge: 0.12 });
            put(sh - w / 2 + (w * k) / 2, 0, lift, w * k, h, c.tex, [fin[0], fin[1], fin[2] * k, fin[3]], { shade, edge: 0.16 });
            lines.push(rod(P3(sh - w / 2 + w * k, -h * 0.54, lift), P3(sh - w / 2 + w * k, h * 0.54, lift), GREEN, 0.95 * on * split));
          } else put(0, 0, 0, w, h, c.tex, base, { shade, alpha, edge: 0.16 * shade });
          if (on < 0.02) continue;
          const e = (k: number) => back(clamp((T - k) / 0.9)) * on;
          if (i === 0) {
            // Direction: the frame is composed, with its references around it
            for (const s of [-1, 1]) lines.push(rod(P3((s * w) / 6, -h / 2, 3), P3((s * w) / 6, h / 2, 3), WHITE, 0.3 * on * ease(T), 12), rod(P3(-w / 2, (s * h) / 6, 3), P3(w / 2, (s * h) / 6, 3), WHITE, 0.3 * on * ease(T - 0.2), 12));
            const spots = [[-0.86, -0.3, 0.3], [-0.92, 0.2, 0.55], [0.88, -0.22, 0.45], [0.84, 0.3, 0.2]];
            spots.forEach(([u, v, o], j) => {
              const r = clips[(j + 1) % n], k = e(0.35 + j * 0.16), rw = w * 0.36, rh = h * 0.36, dy = Math.sin(t * 0.8 + j * 1.9) * h * 0.012;
              if (!r?.tex.w || k < 0.02) return;
              lines.push(rod(P3(Math.sign(u) * w * 0.5, v * h * 0.7, 2), P3(u * w - Math.sign(u) * rw * 0.5, v * h + dy, o * w * k), GREEN, 0.5 * on * clamp(k), 14));
              put(u * w, v * h + dy, o * w * k, rw * k, rh * k, r.tex, r.boxes(w / h)[1], { shade: 0.95, edge: 0.2, alpha: clamp(k * 1.4) }, -Math.sign(u) * 0.3);
            });
          } else if (i === 1) {
            // Editing: the clips run under a playhead, in front of the screen they end up on
            const cw = w * 0.3, ch = h * 0.17, run = (T * 0.42) % n, k = e(0.2), o = w * 0.3;
            for (let j = -3; j <= 3; j++) {
              const s = Math.floor(run) + j, r = clips[((s % n) + n) % n], u = (s - run + 0.5) * cw * 1.06;
              if (r?.tex.w && Math.abs(u) < w * 0.98) { const b = r.boxes(cw / ch)[1]; put(u, h * 0.5 + (1 - k) * h * 0.3, o, cw, ch, r.tex, b, { shade: Math.abs(u) < cw / 2 ? 1 : 0.5, alpha: clamp(k) * clamp((w * 0.98 - Math.abs(u)) / (w * 0.16)), edge: 0.2, radius: 4 }); }
            }
            lines.push(rod(P3(0, h * 0.36, o + 4), P3(0, h * 0.62, o + 4), GREEN, 1.1 * on * clamp(k)));
          } else if (i === 2) {
            // Motion: real graphics of this edit travel along their curves and land on the raw take
            const loop = T % 5.4, leave = 1 - ease((loop - 4.7) / 0.6), card = ease((loop - 0.9) / 1.1), ttl = back(clamp((loop - 0.25) / 0.8));
            const curve = (k: number): [number, number, number] => { const a = 1 - k, mixd = (p0: number, p1: number, p2: number, p3: number) => a ** 3 * p0 + 3 * a * a * k * p1 + 3 * a * k * k * p2 + k ** 3 * p3; return P3(mixd(-1.05, -0.9, 0.95, 0.26) * w, mixd(0.34, -0.42, -0.3, 0.28) * h, mixd(0.5, 0.9, 0.7, 0.05) * w); };
            for (let j = 0; j < 14; j++) lines.push(rod(curve(j / 14), curve((j + 1) / 14), GREEN, (j / 14 < card ? 0.8 : 0.2) * on * leave * clamp(T * 1.5 - j * 0.06), 16));
            if (loop > 0.25) put(0, -h * 0.36 - (1 - ttl) * h * 0.28, w * (0.08 + 0.4 * (1 - ttl)), w, w * 0.257, parts[0], [0, 0, 1, 1], { alpha: clamp((loop - 0.25) * 3) * leave * on, radius: 0 }, (1 - ttl) * 0.7);
            const c3 = curve(card);
            if (loop > 0.7) q(...c3, face(i) + (1 - card) * 1.3, w * 0.425, h * 0.2477, parts[1], [0, 0, 1, 1], { alpha: clamp((loop - 0.7) * 4) * leave * on, radius: 0 });
          } else if (i === 4) {
            // Quality control: the safe area, a scan, and a scope that measures the picture that is playing
            const k = ease(T / 0.9) * on, a = 0.43 * w, b = 0.45 * h, s = -b + (b * 2) * (0.5 - 0.5 * Math.cos(T * 0.9));
            for (const u of [-1, 1]) lines.push(rod(P3(u * a, -b, 4), P3(u * a, -b + 2 * b * k, 4), WHITE, 0.34 * k, 12), rod(P3(-a, u * b, 4), P3(-a + 2 * a * k, u * b, 4), WHITE, 0.34 * k, 12));
            lines.push(rod(P3(-w * 0.54, s, 6), P3(w * 0.54, s, 6), GREEN, 0.9 * k));
            const p = see(...P3(phone ? 0 : w * 0.96, phone ? h * 0.36 : h * 0.08, w * 0.12)), sw = (phone ? w * 1.12 : w * 0.8) * p.k, sh = h * (phone ? 0.2 : 0.3) * p.k;
            gl.draw({ x: p.sx, y: p.sy, w: sw * 1.06, h: sh * 1.16, raw: c.tex, fin: c.tex, rawBox: fin, finBox: fin, cut: -9, shade: 0.015, alpha: 0.82 * k, radius: 8, edge: 0.22 });
            gl.scope({ tex: c.tex, box: fin, x: p.sx, y: p.sy, w: sw, h: sh, power: k, n: phone ? 56 : 84 });
          }
        }
        gl.light(lines);
        gl.dust({ x, y, w: w * 2.2, h: h * 0.9, power: AIR.dust * lit, shift: cur * 0.3, n: 120 });
        for (let i = 0; i < n; i++) {
          const c = clips[i];
          if (!c) continue;
          if (i === front && Math.abs(off) < 0.3 && g > 0.3) c.play(); else if (Math.abs(i - front) <= 1 && g > 0.3) { c.pause(); c.load(); } else { c.pause(); c.free(); }
          c.update();
        }
        if (front !== was) { if (was >= 0) since[front] = 0; was = front; }
        tell.current(front, at);
      };
      const tick = (_: number, ms: number) => {
        if (!live || document.hidden) return;
        const dt = Math.min(0.05, ms / 1000), to = clamp(st.progress) * (n - 1);
        t += dt;
        at = Math.abs(to - at) > 1.6 ? to : damp(at, to, 9, dt);
        g = damp(g, clamp(((scrollY - st.start) / size.H + 0.75) / 0.65), 8, dt);
        mouse.x = damp(mouse.x, aim.x + tilt.x, 3, dt);
        mouse.y = damp(mouse.y, aim.y + tilt.y, 3, dt);
        const near = Math.round(at);
        if (Math.abs(at - near) < 0.32) since[near] += Math.min(0.3, ms / 1000);
        paint(ms);
      };
      const aim = { x: 0, y: 0 }, watch = (e: PointerEvent) => { if (e.pointerType === "mouse") { aim.x = (e.clientX / innerWidth) * 2 - 1; aim.y = (e.clientY / innerHeight) * 2 - 1; } };
      const st = ScrollTrigger.create({ trigger: set, start: "top top", end: "bottom bottom", onRefresh: measure });
      const early = ScrollTrigger.create({ trigger: set, start: "top 260%", once: true, onEnter: () => whenIdle(build) });
      const sight = ScrollTrigger.create({ trigger: set, start: "top bottom", end: "bottom top", onToggle: (x) => { live = x.isActive; if (!live) clips.forEach((c) => { c?.pause(); c?.free(); }); } });
      pin.addEventListener("pointermove", watch, { passive: true });
      measure();
      gsap.ticker.add(tick);
      return () => {
        gone = true;
        gsap.ticker.remove(tick);
        pin.removeEventListener("pointermove", watch);
        [st, early, sight].forEach((x) => x.kill());
        clips.forEach((c) => c?.dispose());
        gl?.dispose();
      };
    });
  });
  return <canvas ref={plate} className="stage" aria-hidden="true" />;
}
