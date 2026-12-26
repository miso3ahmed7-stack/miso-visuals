import {
  ACESFilmicToneMapping, BoxGeometry, type BufferGeometry, CapsuleGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Fog, Group,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, Path, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Shape, SphereGeometry,
  SRGBColorSpace, type Texture, TextureLoader, TorusGeometry, WebGLRenderer,
} from "three";
import { FRAMES } from "@/lib/defaults";
import { studio } from "./studio";

/** Where something is: pixels from the centre of the view, y up, z towards the viewer. h is its height on screen at z = 0. */
export type Pose = { x: number; y: number; z?: number; h: number; rx?: number; ry?: number; rz?: number; a?: number; /** Width compared with 9:16, cropping the picture. */ wide?: number; glow?: number };
export type Pic = { root: Group; set: (p: Pose) => void };
/** calm is a corner with text in it (0–1): tools falling towards it sink into the haze first. */
export type Tools = (now: number, drift: number, dive?: number, calm?: number) => void;
export type Room = { scene: Scene; world: Group; tools: Tools };

const FOV = 32;
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const out = (u: number) => (u >= 1 ? 1 : 1 - 2 ** (-10 * u));

/**
 * The deep space behind the page. One WebGL canvas is shared by the scenes that need it and moves to whichever is on
 * screen. A pixel at depth zero is a CSS pixel, so 3D pictures line up with anything drawn in 2D over them.
 */
function makeSpace() {
  const canvas = document.createElement("canvas");
  canvas.className = "space";
  canvas.setAttribute("aria-hidden", "true");
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  gl.toneMapping = ACESFilmicToneMapping;
  const small = innerWidth < 861;
  let ratio = Math.min(devicePixelRatio, small ? 1.6 : 1.75), W = 1, H = 1, last = 0, slow = 0;
  const cam = new PerspectiveCamera(FOV, 1, 10, 12000);
  const pm = new PMREMGenerator(gl);
  const env = pm.fromScene(studio(), 0.03).texture;
  pm.dispose();
  const load = new TextureLoader();
  const depth = () => H / 2 / Math.tan((FOV * Math.PI) / 360);

  const picture = (src: string) => {
    const t = load.load(src);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  /* A print with thickness: rounded corners, picture on the face, metal on the edge. One unit tall. */
  const slab = (() => {
    const w = 9 / 32, h = 0.5, r = 0.02, s = new Shape();
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
    s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    const g = new ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 6 });
    g.translate(0, 0, -0.014);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (w * 2) + 0.5, p.getY(i) + 0.5);
    return g;
  })();
  const blur = (() => {
    const c = document.createElement("canvas");
    c.width = 72; c.height = 128;
    const x = c.getContext("2d")!;
    x.filter = "blur(9px)";
    x.fillStyle = "#fff";
    x.fillRect(17, 17, 38, 94);
    return new CanvasTexture(c);
  })();
  const sheet = new PlaneGeometry(1, 1);

  /** A picture hanging in the room, with a soft halo (dark room) or shadow (bright room) behind it. */
  const pic = (to: Object3D, map: Texture | null, halo: string, color = "#ffffff"): Pic => {
    const root = new Group();
    const face = new MeshBasicMaterial({ map, color, transparent: true, toneMapped: false });
    const edge = new MeshStandardMaterial({ color: "#7d8983", metalness: 0.9, roughness: 0.35, transparent: true, envMap: env });
    const body = new Mesh(slab, [face, edge]);
    const back = new Mesh(sheet, new MeshBasicMaterial({ map: blur, color: halo, transparent: true, depthWrite: false, toneMapped: false }));
    back.position.set(0, halo === "#0b110e" ? -0.035 : 0, -0.05);
    root.add(back, body);
    root.visible = false;
    to.add(root);
    return {
      root,
      set({ x, y, z = 0, h, rx = 0, ry = 0, rz = 0, a = 1, wide = 1, glow = 0.4 }) {
        root.visible = a > 0.004;
        if (!root.visible) return;
        root.position.set(x, y, z);
        root.rotation.set(rx, ry, rz);
        root.scale.set(h * wide, h, h);
        back.scale.set((9 / 16) * 1.9, 1.36, 1);
        face.opacity = edge.opacity = a;
        face.depthWrite = edge.depthWrite = a > 0.98;
        (back.material as MeshBasicMaterial).opacity = glow * a;
        if (map) {
          map.repeat.set(Math.min(1, wide), Math.min(1, 1 / wide));
          map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);
        }
      },
    };
  };

  /* The editor's tools, cast in metal. Each fits a box about one unit wide. */
  const cast = (mats: { metal: MeshStandardMaterial; dark: MeshStandardMaterial; lit: MeshStandardMaterial }) => {
    const { metal, dark, lit } = mats;
    const cut = (pts: [number, number][], d = 0.12, holes: Path[] = []) => {
      const s = new Shape();
      pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      s.holes = holes;
      return new ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 20 }).translate(0, 0, -d / 2);
    };
    const put = (g: Group, geo: BufferGeometry, m: MeshStandardMaterial, x = 0, y = 0, z = 0, rz = 0, rx = 0) => {
      const o = new Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, 0, rz);
      g.add(o);
      return o;
    };
    const round = (r: number) => { const p = new Path(); p.absarc(0, 0, r, 0, TAU, true); return p; };
    const slot = (x: number, y: number, w: number, h: number) => { const p = new Path(); p.moveTo(x, y); p.lineTo(x, y + h); p.lineTo(x + w, y + h); p.lineTo(x + w, y); return p; };
    return {
      playhead: () => { const g = new Group(); put(g, cut([[-0.22, 0.3], [0.22, 0.3], [0.22, 0.05], [0, -0.18], [-0.22, 0.05]], 0.16), lit, 0, 0.3); put(g, new CapsuleGeometry(0.024, 0.8, 4, 10), metal, 0, -0.28); return g; },
      key: () => { const g = new Group(); put(g, cut([[0, 0.4], [0.4, 0], [0, -0.4], [-0.4, 0]], 0.18), lit); return g; },
      razor: () => {
        const g = new Group(), holes = [slot(-0.3, -0.035, 0.6, 0.07), slot(-0.06, -0.12, 0.12, 0.24)];
        holes.length = 1;
        put(g, cut([[-0.5, -0.22], [-0.46, -0.28], [0.46, -0.28], [0.5, -0.22], [0.5, 0.22], [0.46, 0.28], [-0.46, 0.28], [-0.5, 0.22]], 0.02, holes), metal);
        return g;
      },
      scissors: () => {
        const g = new Group();
        for (const s of [1, -1]) {
          const half = new Group();
          put(half, cut([[-0.05, -0.05], [0.07, -0.02], [0.05, 0.3], [0, 0.62], [-0.05, 0.3]], 0.035), metal, 0, 0, s * 0.03);
          put(half, new CapsuleGeometry(0.035, 0.22, 4, 10), dark, s * -0.05, -0.15, s * 0.03, s * -0.3);
          put(half, new TorusGeometry(0.14, 0.04, 12, 32), dark, s * -0.16, -0.38, s * 0.03);
          half.scale.x = s;
          half.rotation.z = s * 0.24;
          half.userData.snip = s;
          g.add(half);
        }
        put(g, new CylinderGeometry(0.045, 0.045, 0.16, 20), lit, 0, 0, 0, 0, Math.PI / 2);
        return g;
      },
      clapper: () => {
        const g = new Group();
        put(g, new BoxGeometry(0.95, 0.56, 0.07), dark, 0, -0.16);
        for (const [y, r] of [[0.19, 0], [0.33, 0.24]] as const) {
          const bar = new Group();
          bar.position.set(-0.47, y, 0);
          bar.rotation.z = r;
          put(bar, new BoxGeometry(0.95, 0.11, 0.08), dark, 0.475);
          for (let i = 0; i < 4; i++) put(bar, cut([[-0.05, -0.045], [0.05, -0.045], [0.1, 0.045], [0, 0.045]], 0.06), metal, 0.12 + i * 0.23, 0, 0);
          g.add(bar);
        }
        for (const y of [-0.06, -0.24]) put(g, new BoxGeometry(0.8, 0.012, 0.08), metal, 0, y);
        return g;
      },
      film: () => {
        const holes = Array.from({ length: 6 }, (_, i) => [slot(-0.53 + i * 0.19, 0.21, 0.09, 0.08), slot(-0.53 + i * 0.19, -0.29, 0.09, 0.08)]).flat();
        holes.push(...[-0.54, -0.16, 0.22].map((x) => slot(x, -0.15, 0.32, 0.3)));
        const g = new Group();
        put(g, cut([[-0.6, -0.34], [0.6, -0.34], [0.6, 0.34], [-0.6, 0.34]], 0.025, holes), dark);
        return g;
      },
      curve: () => {
        const g = new Group();
        put(g, new CapsuleGeometry(0.018, 1, 4, 8), metal, 0, 0, 0, Math.PI / 2.6);
        for (const s of [-1, 1]) put(g, new SphereGeometry(0.075, 24, 16), lit, s * 0.48, s * -0.2);
        put(g, new BoxGeometry(0.17, 0.17, 0.17), metal);
        return g;
      },
      sound: () => { const g = new Group(); [0.24, 0.5, 0.34, 0.8, 0.56, 0.95, 0.42, 0.66, 0.28].forEach((h, i) => put(g, new CapsuleGeometry(0.032, h * 0.7, 4, 10), i % 3 === 0 ? lit : metal, (i - 4) * 0.12)); return g; },
      arrow: () => { const g = new Group(); put(g, cut([[-0.26, 0.45], [-0.26, -0.3], [-0.08, -0.14], [0.04, -0.42], [0.16, -0.37], [0.05, -0.09], [0.3, -0.07]], 0.13), metal); return g; },
      type: () => { const g = new Group(); put(g, cut([[-0.36, 0.4], [0.36, 0.4], [0.36, 0.2], [0.1, 0.2], [0.1, -0.42], [-0.1, -0.42], [-0.1, 0.2], [-0.36, 0.2]], 0.17), dark); return g; },
      wheel: () => {
        const g = new Group();
        const s = new Shape();
        s.absarc(0, 0, 0.45, 0, TAU);
        s.holes = [round(0.33)];
        put(g, new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, curveSegments: 40 }).translate(0, 0, -0.035), dark);
        put(g, new CylinderGeometry(0.2, 0.22, 0.14, 36), metal, 0, 0, 0, 0, Math.PI / 2);
        put(g, new SphereGeometry(0.06, 20, 14), lit, 0.2, 0.33, 0.05);
        return g;
      },
    };
  };

  const room = (bright: boolean): Room => {
    const scene = new Scene(), world = new Group();
    const bg = new Color(bright ? "#e3e9e4" : "#080b0a");
    scene.environment = env;
    scene.environmentIntensity = bright ? 1.15 : 0.9;
    scene.fog = new Fog(bg, 1, 2);
    const key = new DirectionalLight("#ffffff", bright ? 2.6 : 2.2);
    key.position.set(-0.6, 1, 1);
    const rim = new DirectionalLight("#1fff7a", bright ? 0.9 : 3.4);
    rim.position.set(0.9, 0.25, -0.5);
    scene.add(world, key, rim);
    const mats = {
      metal: new MeshStandardMaterial({ color: bright ? "#8f9a95" : "#a9b5af", metalness: 0.95, roughness: 0.26 }),
      dark: new MeshStandardMaterial({ color: bright ? "#1a211e" : "#3a4540", metalness: 0.75, roughness: 0.38 }),
      lit: new MeshStandardMaterial({ color: "#12c75a", metalness: 0.45, roughness: 0.3, emissive: "#0c9a47", emissiveIntensity: bright ? 0.35 : 0.9 }),
    };
    const make = cast(mats);
    const order = ["scissors", "key", "clapper", "playhead", "film", "arrow", "curve", "razor", "sound", "key", "type", "wheel", "scissors", "playhead", "razor", "film"] as const;
    // Lanes keep the middle clear. Everything falls slowly by itself and faster with the scroll.
    const items = order.slice(0, small ? 9 : bright ? 12 : 16).map((kind, i, all) => {
      const g = make[kind]();
      const r = (n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
      world.add(g);
      const side = i % 2 ? 1 : -1;
      return { g, side, lane: 0.3 + 0.72 * r(1), y: (i + r(2) * 0.6) / all.length, z: (bright ? 0.55 : 0.25) + r(3) * 0.95, size: 0.11 + r(4) * 0.06, sx: 0.3 + r(5), sy: 0.3 + r(6), sz: r(7) - 0.5, fall: 0.75 + r(8) * 0.5 };
    });
    const tools: Tools = (now, drift, dive = 0, calm = 0) => {
      const D = depth(), t = now / 1000;
      (scene.fog as Fog).near = D * 1.02;
      (scene.fog as Fog).far = D * (bright ? 2.05 : 2.2);
      for (const o of items) {
        let z = -o.z * H * 0.92 + dive * H * 1.9;
        const far = (D - z) / D, span = H * far * 1.5;
        const y = ((((o.y - (t * 0.016 + drift) * o.fall) % 1) + 1) % 1) * span - span / 2;
        // In the bright room they keep to the stage beside the list.
        const x = bright && !small ? (0.21 + (o.lane - 0.3) * 0.37 * o.side) * W * far : (o.side * o.lane * W * far) / 2;
        if (o.side < 0) z -= calm * clamp((0.12 * H - y / far) / (0.22 * H)) * H * 2.6;
        if (bright && small) z -= clamp((-0.16 * H - y / far) / (0.1 * H)) * H * 2.6 * (1 - dive);
        o.g.visible = z < D * 0.9;
        o.g.position.set(x, y, z);
        o.g.rotation.set(t * 0.16 * o.sx + drift * 7 * o.sx + o.y * 9, t * 0.2 * o.sy + drift * 6 * o.sy, o.sz * 2 + drift * 3 * o.sz);
        o.g.scale.setScalar(H * o.size * (small ? 0.8 : 1));
        for (const c of o.g.children) if (c.userData.snip) c.rotation.z = c.userData.snip * (0.2 + 0.13 * Math.sin(t * 1.7 + o.y * 20));
      }
    };
    return { scene, world, tools };
  };

  /** Move the canvas into a scene's frame and match its size. */
  const attach = (host: HTMLElement) => {
    if (canvas.parentElement !== host) host.prepend(canvas);
    const w = host.clientWidth, h = host.clientHeight;
    if (w === W && h === H) return;
    W = w;
    H = h;
    gl.setPixelRatio(ratio);
    gl.setSize(W, H, false);
    cam.aspect = W / H;
    cam.position.z = depth();
    cam.updateProjectionMatrix();
  };
  const render = (r: Room, now: number) => {
    // A device that can't keep up gets fewer pixels rather than fewer frames.
    const dt = now - last;
    last = now;
    if (dt > 30 && dt < 120 && ratio > 0.8 && ++slow > 40) { slow = 0; ratio *= 0.78; gl.setPixelRatio(ratio); gl.setSize(W, H, false); }
    gl.render(r.scene, cam);
  };

  /* The opening of the work: films arrive from both sides and from above, hang around the title, and the camera flies through them. */
  let hall: { room: Room; pics: { p: Pic; at: number[]; from: "l" | "r" | "t" }[] } | null = null;
  const SPOTS: [number, number, number, "l" | "r" | "t"][] = [
    [-0.42, 0.1, 0, "l"], [0.43, -0.07, 0.05, "r"], [-0.1, 0.46, -0.45, "t"], [0.36, 0.33, -0.2, "r"], [-0.35, -0.34, 0.08, "l"], [0.14, 0.5, -0.95, "t"],
    [-0.57, -0.13, -0.6, "l"], [0.55, -0.34, -0.5, "r"], [-0.33, 0.44, -0.75, "t"], [0.24, -0.46, -0.65, "r"], [-0.68, 0.34, -1.15, "l"], [0.7, 0.24, -1.15, "r"], [-0.05, -0.5, -0.5, "l"], [0.46, 0.62, -1.1, "t"],
  ];
  const work = (host: HTMLElement, s: { arrive: number; dive: number; cur: number; px: number; py: number }, now: number) => {
    attach(host);
    if (!hall) {
      const r = room(false);
      hall = { room: r, pics: SPOTS.slice(0, small ? 10 : 14).map(([x, y, z, from], i) => ({ p: pic(r.world, picture(FRAMES[i % FRAMES.length]), "#1fff7a"), at: [x, y, z], from })) };
    }
    const D = depth(), { room: r, pics } = hall, tall = H * (small ? 0.2 : 0.34);
    pics.forEach(({ p, at: [x, y, z], from }, i) => {
      const u = clamp((s.arrive - i * 0.035) / 0.55), k = out(u), away = 1 - k;
      const dive = s.dive ** 1.5, Z = z * H + dive * H * 3.4 - away * H * 0.5;
      const near = clamp((D * 0.86 - Z) / (D * 0.3));
      p.set({
        x: x * W * (small ? 1.02 : 1) * (1 + dive * 0.35) + (from === "l" ? -1 : from === "r" ? 1 : 0) * away * W * 0.95,
        y: y * H * (small ? 0.86 : 0.82) * (1 + dive * 0.3) + (from === "t" ? away * H * 1.15 : 0) + Math.sin(now / 1900 + i * 1.3) * H * 0.008,
        z: Z, h: tall,
        ry: -x * 0.75 + (from === "l" ? -1.5 : from === "r" ? 1.5 : 0) * away, rx: y * 0.35 + (from === "t" ? 1.5 * away : 0), rz: Math.sin(i * 2.4) * 0.06 + away * 0.25 * (i % 2 ? 1 : -1),
        a: clamp(u * 5) * near, glow: 0.24,
      });
    });
    r.world.rotation.set(s.py * 0.03, s.px * 0.05, 0);
    r.tools(now, s.cur * 0.22, 0, clamp((s.cur + 0.7) * 2.5));
    render(r, now);
  };

  return { attach, render, room, pic, picture, work, sheet, depth, size: () => [W, H] as const };
}
export type Space = ReturnType<typeof makeSpace>;
let made: Space | null = null;
export const getSpace = () => (made ??= makeSpace());
