import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, BufferAttribute, Color, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, PointLight, Scene, ShapePath, WebGLRenderer,
} from "three";
import font from "./glyphs.json";

const GLYPHS = font.glyphs as Record<string, string>;
type Letter = { mesh: Mesh; x: number; y: number; dir: number; r: number; i: number; pop: number; spin: number };

function shapes(d: string) {
  const p = new ShapePath();
  const t = d.split(" ");
  for (let i = 0; i < t.length; ) {
    const n = (k: number) => Number(t[i + k]);
    if (t[i] === "M") { p.moveTo(n(1), n(2)); i += 3; }
    else if (t[i] === "L") { p.lineTo(n(1), n(2)); i += 3; }
    else if (t[i] === "Q") { p.quadraticCurveTo(n(1), n(2), n(3), n(4)); i += 5; }
    else i += 1;
  }
  return p.toShapes(true); // outer contours run counter-clockwise in this font
}

/** A dark studio with a few strip lights: this is what the metal reflects. */
export function studio() {
  const s = new Scene();
  const strip = (color: string, power: number, x: number, y: number, z: number, w: number, h: number) => {
    const m = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.background = new Color("#020a06");
  strip("#eafff2", 9, 0, 5, 3, 9, 1.1);
  strip("#1fff7a", 7, -6, 0.5, 2, 1.4, 7);
  strip("#1fff7a", 5, 6, -1, 1, 1.2, 7);
  strip("#d9ffe8", 3.2, 2, 1.5, 7, 5, 1.6);
  strip("#0fae52", 3, 0, -5, 2, 10, 1.4);
  return s;
}

export function mountWordmark(canvas: HTMLCanvasElement, hero: HTMLElement, scroll: () => { p: number; k: number }) {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.15;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(gl);
  const env = pmrem.fromScene(studio(), 0.035);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.95;
  const cam = new PerspectiveCamera(32, 1, 10, 12000);
  const world = new Group();
  scene.add(world, new AmbientLight("#bfffd8", 0.25));
  const key = new DirectionalLight("#f4fff8", 3.4);
  key.position.set(-0.35, 0.5, 1.4);
  const lamp = new PointLight("#1fff7a", 0, 0, 1.6);
  scene.add(key, lamp);
  const face = new MeshStandardMaterial({ vertexColors: true, metalness: 0.42, roughness: 0.22, emissive: "#0b2416", emissiveIntensity: 0.6 });
  const side = new MeshStandardMaterial({ color: "#1fe873", metalness: 1, roughness: 0.3, emissive: "#03331a" });

  const pin = hero.querySelector<HTMLElement>(".pin")!;
  const halves = [...hero.querySelectorAll<HTMLElement>(".wm-l, .wm-r")];
  const made = new Map<string, ExtrudeGeometry>();
  let letters: Letter[] = [];
  let w = 1, h = 1, size = 1, ratio = Math.min(devicePixelRatio, 2);

  const geometry = (c: string) => {
    let g = made.get(c);
    if (!g) {
      g = new ExtrudeGeometry(shapes(GLYPHS[c]), { depth: 620, bevelEnabled: true, bevelThickness: 40, bevelSize: 22, bevelOffset: -22, bevelSegments: 3, curveSegments: 7 });
      g.translate(0, 0, -620);
      // Lit from above: white at the cap line, falling to green at the baseline.
      const at = g.attributes.position;
      const tint = new Float32Array(at.count * 3);
      const c0 = new Color("#2fd67c"), c1 = new Color("#ffffff"), mix = new Color();
      for (let i = 0; i < at.count; i++) mix.copy(c0).lerp(c1, Math.min(1, Math.max(0, at.getY(i) / 1100))).toArray(tint, i * 3);
      g.setAttribute("color", new BufferAttribute(tint, 3));
      g.computeBoundingBox();
      const b = g.boundingBox!;
      g.userData = { cx: (b.min.x + b.max.x) / 2, cy: (b.min.y + b.max.y) / 2 };
      g.translate(-g.userData.cx, -g.userData.cy, 0);
      made.set(c, g);
    }
    return g;
  };

  /** Reads where the browser put each letter, ignoring any animation in progress. */
  const layout = () => {
    w = pin.clientWidth;
    h = pin.clientHeight;
    gl.setPixelRatio(ratio);
    gl.setSize(w, h, false);
    cam.aspect = w / h;
    cam.position.z = h / 2 / Math.tan((cam.fov * Math.PI) / 360); // one unit is one CSS pixel at z = 0
    cam.updateProjectionMatrix();
    world.clear();
    letters = [];
    const o = pin.getBoundingClientRect();
    for (const el of halves) {
      const inner = el.querySelector("i")!;
      const saved = el.style.transform;
      el.style.transform = "none";
      const text = inner.firstChild as Text;
      size = parseFloat(getComputedStyle(inner).fontSize);
      const k = size / font.upm;
      const range = document.createRange();
      for (let i = 0; i < text.length; i++) {
        const c = text.data[i].toUpperCase();
        if (!GLYPHS[c]) continue;
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        const r = range.getBoundingClientRect();
        const g = geometry(c);
        const mesh = new Mesh(g, [face, side]);
        mesh.scale.setScalar(k);
        const x = r.left - o.left - w / 2 + g.userData.cx * k;
        const y = h / 2 - (r.top - o.top + font.ascent * k) + g.userData.cy * k;
        world.add(mesh);
        letters.push({ mesh, x, y, dir: el.classList.contains("wm-l") ? -1 : 1, r: ((letters.length * 7919) % 100) / 100, i: letters.length, pop: 0, spin: 0 });
      }
      el.style.transform = saved;
    }
  };

  // Letters the outline set doesn't cover would leave holes, so keep the HTML version then.
  if (halves.some((el) => [...(el.textContent ?? "")].some((c) => !GLYPHS[c.toUpperCase()]))) {
    gl.dispose();
    return () => {};
  }
  hero.classList.add("is-3d");
  layout();

  const ptr = { x: 0, y: 0, tx: 0, ty: 0, live: false };
  const move = (e: PointerEvent | TouchEvent) => {
    const p = "touches" in e ? e.touches[0] : e;
    ptr.live = true;
    ptr.tx = (p.clientX / innerWidth) * 2 - 1;
    ptr.ty = (p.clientY / innerHeight) * 2 - 1;
  };
  // A press sends a shockwave through the word.
  let hit = { x: 0, y: 0, t: -1e9 };
  const press = (e: PointerEvent) => { hit = { x: e.clientX - w / 2, y: h / 2 - e.clientY, t: performance.now() }; };
  const born = performance.now();
  const wait = Math.max(0, (document.documentElement.dataset.seen ? 450 : 1500) - born); // land as the opening shutters part
  const ease = (t: number) => 1 - Math.pow(1 - t, 4);
  let raf = 0, last = born, slow = 0, seen = true;

  const frame = (now: number) => {
    raf = 0;
    if (!seen || document.hidden) return;
    raf = requestAnimationFrame(frame);
    const { p, k } = scroll();
    const gone = p > 0.19;
    canvas.style.visibility = gone ? "hidden" : "visible";
    if (gone) return;
    const dt = now - last;
    last = now;
    if (dt > 28 && dt < 120 && ratio > 1 && ++slow > 30) { slow = 0; ratio = Math.max(1, ratio * 0.75); gl.setPixelRatio(ratio); gl.setSize(w, h, false); }
    ptr.x += (ptr.tx - ptr.x) * 0.07;
    ptr.y += (ptr.ty - ptr.y) * 0.07;
    const t = (now - born) / 1000;
    world.rotation.y = ptr.x * 0.27 + Math.sin(t * 0.55) * 0.1;
    world.rotation.x = 0.2 + ptr.y * 0.2 + Math.sin(t * 0.42) * 0.04;
    lamp.position.set((ptr.x * w) / 2, (-ptr.y * h) / 2, size * 1.5);
    lamp.intensity = size * size * 3;
    for (const l of letters) {
      const a = ease(Math.min(1, Math.max(0, (now - born - wait - l.i * 55) / 1500)));
      const q = k * k;
      // Letters near the hand leap out and twist; the wave from a press reaches them by distance.
      const dx = l.x - (ptr.x * w) / 2, dy = l.y + (ptr.y * h) / 2;
      const near = Math.exp(-(dx * dx + dy * dy) / (size * size * 0.55)) * (ptr.live ? 1 : 0);
      l.pop += (near - l.pop) * 0.12;
      l.spin += ((ptr.tx - ptr.x) * near * 5 - l.spin) * 0.08;
      const age = (now - hit.t) / 1000 - Math.hypot(l.x - hit.x, l.y - hit.y) / (w * 1.1);
      const wave = age > 0 && age < 1.4 ? Math.sin(age * 9) * Math.exp(-age * 3.2) : 0;
      l.mesh.position.set(l.x + l.dir * q * w * (0.25 + l.r * 0.5), l.y + (l.r - 0.5) * q * h * 0.9 + (1 - a) * -size * 0.6, size * 0.1 + (1 - a) * -h * 1.6 + q * h * (0.7 + l.r * 0.7) + l.pop * size * 0.85 + wave * size * 1.5);
      l.mesh.rotation.set((l.r - 0.5) * q * 3 + (1 - a) * 1.1 + wave * 0.9, (1 - a) * -3.6 + l.dir * q * -1.6 + Math.sin(t * 0.8 + l.i * 0.5) * 0.05 + l.spin, (l.r - 0.5) * q * 1.4);
    }
    gl.render(scene, cam);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
  io.observe(hero);
  let pending: ReturnType<typeof setTimeout>;
  let was = innerWidth;
  const ro = new ResizeObserver(() => {
    clearTimeout(pending);
    pending = setTimeout(() => { if (innerWidth !== was || pin.clientHeight !== h) { was = innerWidth; layout(); } }, 120);
  });
  ro.observe(pin);
  addEventListener("pointermove", move, { passive: true });
  addEventListener("touchmove", move, { passive: true });
  addEventListener("pointerdown", press, { passive: true });
  document.addEventListener("visibilitychange", wake);
  wake();
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(pending);
    io.disconnect();
    ro.disconnect();
    removeEventListener("pointermove", move);
    removeEventListener("touchmove", move);
    removeEventListener("pointerdown", press);
    document.removeEventListener("visibilitychange", wake);
    hero.classList.remove("is-3d");
    made.forEach((g) => g.dispose());
    env.dispose();
    pmrem.dispose();
    gl.dispose();
  };
}
