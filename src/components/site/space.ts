import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, CanvasTexture, Color, DirectionalLight, ExtrudeGeometry, Fog, Group, type Material, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, type Object3D, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Shape, SRGBColorSpace, type Texture,
  TextureLoader, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FRAMES } from "@/lib/defaults";

/** Where something is: pixels from the centre of the view, y up, z towards the viewer. h is its height on screen at z = 0. */
export type Pose = { x: number; y: number; z?: number; h: number; rx?: number; ry?: number; rz?: number; a?: number; /** Width compared with 9:16, cropping the picture. */ wide?: number; glow?: number };
export type Pic = { root: Group; set: (p: Pose) => void };
/** calm is a corner with text in it (0–1): tools falling towards it sink into the haze first. */
export type Tools = (now: number, drift: number, dive?: number, calm?: number) => void;
export type Room = { scene: Scene; world: Group; tools: Tools };

/** Set while filming the team scene for phones (see blender/README.md): full resolution, no adapting. */
const CAPTURE = process.env.NEXT_PUBLIC_CAPTURE === "1";
const FOV = 32;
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
  let ratio = CAPTURE ? devicePixelRatio : Math.min(devicePixelRatio, 2), W = 1, H = 1, last = 0, slow = 0;
  const cam = new PerspectiveCamera(FOV, 1, 10, 12000);
  const pm = new PMREMGenerator(gl);
  /** A product-photography set: big soft boxes in a dark (or white) cyclorama. This is what the metal reflects. */
  const set = (bright: boolean) => {
    const s = new Scene();
    const shell = new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: bright ? "#7d8580" : "#050706", side: BackSide }));
    s.add(shell);
    const box = (c: string, k: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    box("#ffffff", bright ? 9 : 11, -6, 9, 7, 11, 5);
    box("#fff6ea", bright ? 6 : 5, -11, 0, 3, 2, 12);
    box(bright ? "#dff5e8" : "#25ff80", bright ? 5 : 6, 11, 2, -1, 3, 11);
    box("#ffffff", bright ? 5 : 3.5, 3, -9, 6, 9, 1.4);
    box("#cfe8da", 4, 1, 6, -11, 14, 1.6);
    const t = pm.fromScene(s, 0.015).texture;
    return t;
  };
  const env = set(false), day = set(true);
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

  let tray: Promise<Map<string, Mesh[]>> | null = null;
  const kit = () => (tray ??= new GLTFLoader().loadAsync("/tools.glb").then((f) => {
    const all = new Map<string, Mesh[]>();
    for (const top of f.scene.children) {
      const parts: Mesh[] = [];
      top.traverse((o) => { if (o instanceof Mesh) parts.push(o); });
      all.set(top.name, parts);
    }
    return all;
  }));

  const room = (bright: boolean): Room => {
    const scene = new Scene(), world = new Group();
    const bg = new Color(bright ? "#e3e9e4" : "#080b0a");
    scene.environment = bright ? day : env;
    scene.environmentIntensity = bright ? 1 : 1.15;
    scene.fog = new Fog(bg, 1, 2);
    const key = new DirectionalLight("#ffffff", bright ? 2.6 : 2.2);
    key.position.set(-0.6, 1, 1);
    const rim = new DirectionalLight("#1fff7a", bright ? 0.9 : 3.4);
    rim.position.set(0.9, 0.25, -0.5);
    scene.add(world, key, rim);
    // The tools were modelled in Blender (public/tools.glb); its materials are matched here by name.
    const mats: Record<string, Material> = {
      st: new MeshStandardMaterial({ color: "#c3cbc7", metalness: 1, roughness: 0.2 }),
      bk: new MeshPhysicalMaterial({ color: bright ? "#121614" : "#1c2220", metalness: 0.55, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
      gr: new MeshPhysicalMaterial({ color: "#04a34a", metalness: 0.25, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }),
      rb: new MeshStandardMaterial({ color: "#151817", metalness: 0, roughness: 0.6 }),
      wh: new MeshPhysicalMaterial({ color: "#e4eae6", metalness: 0, roughness: 0.3, clearcoat: 0.7 }),
      gl: new MeshStandardMaterial({ color: "#0bbf56", emissive: "#12e06a", emissiveIntensity: 0.9, roughness: 0.3 }),
    };
    const order = ["scissors", "clap", "wheel", "film", "play", "arrow", "razor", "curve", "clap", "scissors", "film", "wheel", "key", "wave", "play", "razor"] as const;
    // Lanes keep the middle clear. Everything falls slowly by itself and faster with the scroll.
    const items = order.slice(0, small ? 9 : bright ? 12 : 16).map((kind, i, all) => {
      const g = new Group();
      void kit().then((all) => {
        const src = all.get(kind);
        if (!src) return;
        for (const m of src) g.add(new Mesh(m.geometry, mats[(m.material as Material).name] ?? mats.st));
      }).catch(() => {});
      const r = (n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
      world.add(g);
      const side = i % 2 ? 1 : -1;
      return { g, side, lane: 0.3 + 0.72 * r(1), y: (i + r(2) * 0.6) / all.length, z: (bright ? 0.55 : 0.25) + r(3) * 0.95, size: (kind === "key" ? 0.07 : 0.115) + r(4) * 0.05, sx: 0.3 + r(5), sy: 0.3 + r(6), sz: r(7) - 0.5, fall: 0.75 + r(8) * 0.5 };
    });
    const tools: Tools = (now, drift, dive = 0, calm = 0) => {
      const D = depth(), t = now / 1000;
      (scene.fog as Fog).near = D * 1.02;
      (scene.fog as Fog).far = D * (bright ? 2.9 : 2.7);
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
    if (!CAPTURE && dt > 34 && dt < 120 && ratio > 1.15 && ++slow > 40) { slow = 0; ratio = Math.max(1.15, ratio * 0.85); gl.setPixelRatio(ratio); gl.setSize(W, H, false); }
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
        a: clamp(u * 5) * near, glow: 0.07,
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
