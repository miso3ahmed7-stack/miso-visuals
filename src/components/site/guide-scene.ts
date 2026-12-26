import {
  ACESFilmicToneMapping, BoxGeometry, type BufferGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
  DoubleSide, ExtrudeGeometry, Group, LatheGeometry, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D,
  PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RepeatWrapping, RingGeometry, Scene, Shape, SphereGeometry, SRGBColorSpace,
  TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Pose = "idle" | "wave" | "point" | "run" | "surf" | "push" | "pull" | "sit" | "jump" | "vibe";
export type Frame = {
  pose: Pose; /** Which way the body faces: 0 is the viewer, + is screen right. Poses that aim pick their own. */ yaw?: number;
  /** Pointing direction, y up. */ dirX: number; dirY: number;
  /** Ground speed in body units per second; negative walks backwards. */ speed: number;
  /** 0–1: how hard it is working against what it pushes. */ effort: number;
  /** 0–1: height of the hop. */ air: number; /** Sideways acceleration, about -1 to 1. */ sway: number;
  lookX: number; lookY: number; talking: boolean; now: number; dt: number;
};
export type Actor = { draw: (f: Frame) => void; dispose: () => void };

/** Half the height of the view in body units, and the height the view is centred on. The floor is y = 0. */
export const VIEW = 1.3, MID = 1.12;
/** How far in front of its spine the palms meet the thing being pushed. */
export const REACH = 0.6;

const HIP = 0.98, THIGH = 0.45, SHIN = 0.45, ANKLE = 0.1, UPPER = 0.31, FORE = 0.3;

/** Everything a pose decides. Hands are measured from their shoulder, feet from the floor under the body. */
const REST = {
  px: 0, py: 0, pz: 0, yaw: 0, lean: 0.02, bend: 0.02, twist: 0, roll: 0,
  lhx: -0.06, lhy: -0.56, lhz: 0.08, rhx: 0.06, rhy: -0.56, rhz: 0.08,
  lp: 0, rp: 0, lt: 0, rt: 0, li: 0.45, ri: 0.45, lc: 0.55, rc: 0.55,
  lfx: -0.15, lfy: 0, lfz: 0.02, lfp: 0, rfx: 0.15, rfy: 0, rfz: -0.03, rfp: 0,
  walk: 0, pin: 0, brow: 0, open: 1, nod: 0,
};
type Joints = typeof REST;
const KEYS = Object.keys(REST) as (keyof Joints)[];

/** A dark studio with a few strip lights: this is what the metal reflects. */
function studio() {
  const s = new Scene();
  const strip = (color: string, power: number, x: number, y: number, z: number, w: number, h: number) => {
    const m = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.background = new Color("#070a08");
  strip("#f3faf6", 8, 0, 5, 3, 9, 1.1);
  strip("#1fff7a", 3.4, -6, 0.5, 2, 1.4, 7);
  strip("#1fff7a", 2.4, 6, -1, 1, 1.2, 7);
  strip("#d9ffe8", 3.2, 2, 1.5, 7, 5, 1.6);
  strip("#2a3a31", 2, 0, -5, 2, 10, 1.4);
  return s;
}

/**
 * The guide: a film-set robot. Its head is a cinema camera with a matte box for an eyebrow, it wears an
 * editor's headphones, and it moves with inverse kinematics: feet plant on the floor, palms land on whatever
 * it pushes. Built from code, so there is no model file to download.
 */
export function makeActor(canvas: HTMLCanvasElement): Actor {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.toneMapping = ACESFilmicToneMapping;
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.setSize(canvas.clientWidth, canvas.clientHeight, false);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(gl);
  const env = pmrem.fromScene(studio(), 0.03);
  scene.environment = env.texture;
  scene.environmentIntensity = 1.2;
  const cam = new PerspectiveCamera(20, 1, 0.1, 40);
  const away = VIEW / Math.tan((10 * Math.PI) / 180);
  cam.position.set(0, MID + 0.5, away);
  cam.lookAt(0, MID, 0);
  const sun = new DirectionalLight("#fff6ea", 3);
  sun.position.set(-1.8, 4.2, 3.4);
  sun.target.position.set(0, 1, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1.6, bottom: -1.5, near: 1, far: 9 });
  const rim = new DirectionalLight("#1fff7a", 1.6);
  rim.position.set(2.6, 1.8, -2.6);
  const kick = new DirectionalLight("#dfeee6", 1.2);
  kick.position.set(-3, 0.6, -1.6);
  scene.add(sun, sun.target, rim, kick);

  /* Materials: painted alloy with fine wear, graphite, rubber, machined steel, light. */
  const paint = (w: number, h: number, fn: (c: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    fn(cv.getContext("2d")!);
    return new CanvasTexture(cv);
  };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const wear = paint(256, 256, (c) => {
    c.fillStyle = "#9c9c9c";
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${rnd() > 0.5 ? "255,255,255" : "0,0,0"},${rnd() * 0.12})`; c.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1); }
    for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(255,255,255,${0.1 + rnd() * 0.3})`; c.lineWidth = 0.7; const x = rnd() * 256, y = rnd() * 256; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 40 - 20, y + rnd() * 26 - 13); c.stroke(); }
    for (let i = 0; i < 9; i++) { const x = rnd() * 256, y = rnd() * 256, g = c.createRadialGradient(x, y, 2, x, y, 40); g.addColorStop(0, "rgba(255,255,255,0.22)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }
  });
  wear.wrapS = wear.wrapT = RepeatWrapping;
  const shell = new MeshPhysicalMaterial({ color: "#a7b1ad", metalness: 0.7, roughness: 0.6, roughnessMap: wear, bumpMap: wear, bumpScale: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const green = new MeshPhysicalMaterial({ color: "#07a648", metalness: 0.6, roughness: 0.45, roughnessMap: wear, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const dark = new MeshPhysicalMaterial({ color: "#1b2120", metalness: 0.75, roughness: 0.62, roughnessMap: wear, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const rubber = new MeshStandardMaterial({ color: "#0b0e0d", metalness: 0.1, roughness: 0.78 });
  const steel = new MeshStandardMaterial({ color: "#dfe8e4", metalness: 1, roughness: 0.24 });
  const lit = (c: string, k = 1) => { const m = new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) }); m.toneMapped = false; return m; };
  const neon = lit("#1fff7a");
  const void_ = lit("#010302");

  /* Geometry is gathered per joint and material, then merged, so the whole body is a few dozen draws. */
  const bins = new Map<Object3D, Map<Material, BufferGeometry[]>>();
  const M = new Matrix4(), E = new Group();
  const add = (to: Object3D, g: BufferGeometry, m: Material, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) => {
    E.position.set(...p);
    E.rotation.set(...r);
    E.scale.set(...s);
    E.updateMatrix();
    const flat = g.index ? g.toNonIndexed() : g;
    flat.applyMatrix4(M.copy(E.matrix));
    const byMat = bins.get(to) ?? new Map<Material, BufferGeometry[]>();
    bins.set(to, byMat);
    byMat.set(m, [...(byMat.get(m) ?? []), flat]);
  };
  const joint = (to: Object3D, x = 0, y = 0, z = 0) => {
    const g = new Group();
    g.position.set(x, y, z);
    to.add(g);
    return g;
  };
  const H = Math.PI / 2;
  const box = (w: number, h: number, d: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  const tube = (r: number, l: number, r2 = r, n = 28) => new CylinderGeometry(r, r2, l, n);
  /** A turned shell hanging down from y = 0: pairs of radius and depth. */
  const turned = (...p: [number, number][]) => new LatheGeometry(p.map(([r, y]) => new Vector2(r, -y)).reverse(), 32);
  /** A bevelled plate cut from an outline (right half, mirrored). */
  const plate = (half: [number, number][], depth: number, bevel = 0.025) => {
    const s = new Shape();
    half.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    [...half].reverse().forEach(([x, y]) => s.lineTo(-x, y));
    const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4 });
    return g.translate(0, 0, -depth / 2);
  };
  const bolt = (to: Object3D, x: number, y: number, z: number) => add(to, tube(0.011, 0.012, 0.011, 8), steel, [x, y, z], [H, 0, 0]);
  /** A motor housing: rubber ring, steel cap, a lit seam. */
  const motor = (to: Object3D, r: number, w: number, glow: boolean) => {
    add(to, tube(r, w), dark, [0, 0, 0], [0, 0, H]);
    for (const s of [-1, 1]) {
      add(to, tube(r * 0.72, 0.012), steel, [s * (w / 2 + 0.004), 0, 0], [0, 0, H]);
      add(to, tube(r * 0.42, 0.014), rubber, [s * (w / 2 + 0.008), 0, 0], [0, 0, H]);
      if (glow) add(to, new TorusGeometry(r * 0.86, 0.007, 6, 32), neon, [s * (w / 2 + 0.002), 0, 0], [0, H, 0]);
    }
  };

  const root = new Group();
  scene.add(root);
  const hips = joint(root, 0, HIP);
  add(hips, plate([[0.1, -0.09], [0.15, 0.02], [0.13, 0.08]], 0.13), dark);
  add(hips, plate([[0.05, -0.07], [0.09, 0.03], [0.08, 0.06]], 0.03, 0.012), shell, [0, 0, 0.095]);
  add(hips, tube(0.085, 0.16), rubber, [0, 0.13, 0]);
  for (let i = 0; i < 4; i++) add(hips, new TorusGeometry(0.087, 0.012, 8, 28), dark, [0, 0.085 + i * 0.032, 0], [H, 0, 0]);

  const chest = joint(hips, 0, 0.16);
  add(chest, plate([[0.12, 0], [0.2, 0.16], [0.235, 0.36], [0.17, 0.46]], 0.19, 0.03), dark);
  // Breast plates with a seam between them, over the dark frame
  for (const s of [-1, 1]) {
    const p = new Shape();
    p.moveTo(s * 0.012, 0.19); p.lineTo(s * 0.17, 0.22); p.lineTo(s * 0.215, 0.36); p.lineTo(s * 0.15, 0.445); p.lineTo(s * 0.012, 0.42);
    add(chest, new ExtrudeGeometry(p, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.018, bevelSegments: 4 }), shell, [0, 0, 0.115]);
    add(chest, box(0.035, 0.2, 0.17, 0.014), shell, [s * 0.2, 0.17, 0], [0, 0, s * -0.34]);
    for (let i = 0; i < 3; i++) add(chest, box(0.07, 0.009, 0.012, 0.003), rubber, [s * 0.12, 0.27 + i * 0.022, 0.162], [0, 0, s * 0.12]);
    bolt(chest, s * 0.165, 0.4, 0.162);
    bolt(chest, s * 0.035, 0.215, 0.162);
  }
  add(chest, plate([[0.07, 0.02], [0.115, 0.15]], 0.03, 0.012), green, [0, 0, 0.118]);
  // Playhead badge
  const mark = new Shape();
  mark.moveTo(-0.034, 0.036); mark.lineTo(0.034, 0.036); mark.lineTo(0.034, 0.002); mark.lineTo(0, -0.034); mark.lineTo(-0.034, 0.002);
  add(chest, box(0.115, 0.105, 0.02, 0.02), rubber, [0, 0.335, 0.163]);
  add(chest, new ExtrudeGeometry(mark, { depth: 0.006, bevelEnabled: false }), neon, [0, 0.335, 0.173]);
  // Battery pack
  add(chest, box(0.3, 0.33, 0.09, 0.03), shell, [0, 0.27, -0.165]);
  add(chest, box(0.22, 0.17, 0.02, 0.012), dark, [0, 0.31, -0.213]);
  for (let i = 0; i < 4; i++) add(chest, box(0.03, 0.012, 0.01, 0.004), neon, [-0.06 + i * 0.04, 0.165, -0.212]);
  for (const s of [-1, 1]) add(chest, new TorusGeometry(0.075, 0.012, 8, 20, Math.PI), rubber, [s * 0.1, 0.43, -0.1], [0, H, 0]);
  add(chest, tube(0.06, 0.12), rubber, [0, 0.52, 0]);
  add(chest, new TorusGeometry(0.066, 0.012, 8, 28), steel, [0, 0.5, 0], [H, 0, 0]);

  const label = (w: number, h: number, text: string, size: number) => {
    const tex = paint(w, h, (c) => {
      c.fillStyle = "#eafff2";
      c.font = `900 ${size}px Anybody, Arial, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, w / 2, h / 2);
    });
    tex.colorSpace = SRGBColorSpace;
    return new MeshBasicMaterial({ map: tex, transparent: true });
  };
  const decal = (to: Object3D, m: Material, w: number, h: number, x: number, y: number, z: number, ry = 0) => {
    const mesh = new Mesh(new PlaneGeometry(w, h), m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    to.add(mesh);
  };
  decal(chest, label(256, 96, "MISO", 74), 0.2, 0.075, 0, 0.31, -0.225, Math.PI);

  /* Head: camera body, rails, lens, matte box, headphones. */
  const head = joint(chest, 0, 0.6);
  head.scale.setScalar(1.12);
  add(head, box(0.4, 0.31, 0.3, 0.045), shell, [0, 0.17, -0.03]);
  add(head, box(0.34, 0.255, 0.05, 0.03), dark, [0, 0.17, 0.115]);
  add(head, box(0.3, 0.025, 0.22, 0.01), dark, [0, 0.33, -0.03]);
  for (let i = 0; i < 5; i++) add(head, box(0.02, 0.012, 0.2, 0.004), rubber, [-0.1 + i * 0.05, 0.344, -0.03]); // cooling fins
  add(head, box(0.26, 0.19, 0.03, 0.02), dark, [0, 0.17, -0.19]);
  for (let i = 0; i < 5; i++) add(head, box(0.18, 0.01, 0.012, 0.004), rubber, [0, 0.11 + i * 0.03, -0.207]);
  for (const s of [-1, 1]) {
    bolt(head, s * 0.145, 0.27, 0.142);
    bolt(head, s * 0.145, 0.07, 0.142);
    add(head, tube(0.012, 0.2, 0.012, 12), steel, [s * 0.075, 0.035, 0.12], [H, 0, 0]); // lens rails
  }
  const lens = joint(head, 0, 0.195, 0.14);
  add(lens, tube(0.108, 0.07, 0.118, 48), dark, [0, 0, 0.035], [H, 0, 0]);
  add(lens, tube(0.122, 0.05, 0.122, 48), rubber, [0, 0, 0.085], [H, 0, 0]);
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; add(lens, new BoxGeometry(0.009, 0.012, 0.044), dark, [Math.cos(a) * 0.124, Math.sin(a) * 0.124, 0.085], [0, 0, a]); } // focus gear
  add(lens, new TorusGeometry(0.113, 0.006, 8, 48), neon, [0, 0, 0.115]);
  add(lens, new CylinderGeometry(0.128, 0.116, 0.05, 48, 1, true), steel, [0, 0, 0.142], [H, 0, 0]);
  add(lens, new TorusGeometry(0.125, 0.009, 10, 48), steel, [0, 0, 0.166]);
  add(lens, new RingGeometry(0.09, 0.124, 48), void_, [0, 0, 0.135]);
  add(lens, new CircleGeometry(0.1, 48), void_, [0, 0, 0.12]);
  // The iris: lit ring, aperture blades, two catch-lights
  const irisMap = paint(256, 256, (c) => {
    c.translate(128, 128);
    const g = c.createRadialGradient(0, 0, 40, 0, 0, 126);
    g.addColorStop(0, "#04451f"); g.addColorStop(0.45, "#0fbf55"); g.addColorStop(0.78, "#5dffa0"); g.addColorStop(0.92, "#1fff7a"); g.addColorStop(1, "#032a13");
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, 126, 0, 7); c.fill();
    for (let i = 0; i < 90; i++) { c.rotate((Math.PI * 2) / 90); c.fillStyle = `rgba(1,20,9,${0.12 + rnd() * 0.35})`; c.fillRect(56, -0.8, 46 + rnd() * 14, 1.6); }
    c.fillStyle = "#010302";
    c.beginPath();
    for (let i = 0; i < 9; i++) c.lineTo(Math.cos((i / 9) * Math.PI * 2) * 60, Math.sin((i / 9) * Math.PI * 2) * 60);
    c.fill();
  });
  irisMap.colorSpace = SRGBColorSpace;
  const irisMat = new MeshBasicMaterial({ map: irisMap, transparent: true });
  irisMat.toneMapped = false;
  const iris = joint(lens, 0, 0, 0.128);
  iris.add(new Mesh(new CircleGeometry(0.084, 48), irisMat));
  add(iris, new CircleGeometry(0.017, 20), lit("#ffffff"), [-0.03, 0.034, 0.004]);
  add(iris, new CircleGeometry(0.007, 14), lit("#c9ffe0"), [0.026, -0.028, 0.004]);
  // Coated front element, with the lids sliding behind it
  const LID = 0.099, ROWS = 14;
  const lids = [1, -1].map((s) => {
    const g = new PlaneGeometry(1, 1, 1, ROWS);
    const mesh = new Mesh(g, dark);
    mesh.position.z = 0.137;
    const edge = new Mesh(new BoxGeometry(1, 0.007, 0.003), neon);
    edge.position.z = 0.139;
    lens.add(mesh, edge);
    /** Close to a height: rows of vertices fill the round opening from its rim down (or up) to there. */
    return (to: number) => {
      const at = g.attributes.position;
      for (let i = 0; i <= ROWS; i++) {
        const y = LID + (to - LID) * (i / ROWS), x = Math.sqrt(Math.max(0, LID * LID - y * y));
        const row = s > 0 ? i : ROWS - i;
        at.setXY(row * 2, -x, y * s);
        at.setXY(row * 2 + 1, x, y * s);
      }
      at.needsUpdate = true;
      edge.position.y = to * s;
      edge.scale.x = Math.max(0.001, 2 * Math.sqrt(Math.max(0, LID * LID - to * to)));
    };
  });
  const coat = new MeshPhysicalMaterial({ color: "#06130c", metalness: 0, roughness: 0.03, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0, iridescence: 1, iridescenceIOR: 1.7, specularIntensity: 1 });
  const front = new Mesh(new SphereGeometry(0.2, 40, 16, 0, Math.PI * 2, 0, 0.66), coat);
  front.rotation.x = H;
  front.position.z = 0.012;
  lens.add(front);
  // Matte-box flag: the eyebrow
  const flag = joint(head, 0, 0.335, 0.2);
  add(flag, box(0.29, 0.012, 0.15, 0.005), dark, [0, 0, 0.07]);
  add(flag, box(0.29, 0.016, 0.01, 0.004), neon, [0, 0, 0.146]);
  add(flag, tube(0.011, 0.31, 0.011, 12), steel, [0, 0, 0], [0, 0, H]);
  // Level meter under the lens: it talks
  const meter = [...Array(7)].map((_, i) => {
    const x = (i - 3) * 0.022;
    const bar = new Mesh(new BoxGeometry(0.013, 0.03, 0.008), neon);
    bar.position.set(x, 0.052 + x * x * 3.4, 0.146);
    head.add(bar);
    return bar;
  });
  for (const s of [-1, 1]) {
    add(head, tube(0.105, 0.045, 0.115, 36), rubber, [s * 0.215, 0.17, -0.03], [0, 0, s * H]);
    add(head, tube(0.108, 0.045, 0.108, 36), dark, [s * 0.25, 0.17, -0.03], [0, 0, H]);
    add(head, tube(0.07, 0.012, 0.07, 36), steel, [s * 0.275, 0.17, -0.03], [0, 0, H]);
    add(head, new TorusGeometry(0.086, 0.007, 8, 40), neon, [s * 0.274, 0.17, -0.03], [0, H, 0]);
    add(head, box(0.014, 0.16, 0.035, 0.006), steel, [s * 0.262, 0.31, -0.03], [0, 0, s * 0.12]);
  }
  add(head, new TorusGeometry(0.255, 0.024, 10, 44, Math.PI), rubber, [0, 0.215, -0.03], [0, 0, 0], [1, 0.95, 1.4]);
  const tally = joint(head, 0.145, 0.225, 0.146);
  add(tally, tube(0.013, 0.012, 0.013, 16), lit("#ff3b30"), [0, 0, 0], [H, 0, 0]);

  type Limb = { base: Group; mid: Group; end: Group; a: number; b: number; pole: Vector3; back: boolean };
  type Hand = { palm: Group; index: Group[]; rest: Group[] };
  const digit = (to: Object3D, x: number, y: number, r: number, l: number, m: Material = dark) => {
    const one = joint(to, x, y);
    add(one, new CapsuleGeometry(r, l, 4, 10), m, [0, -l / 2, 0]);
    const two = joint(one, 0, -l - r * 0.5);
    add(two, new CapsuleGeometry(r * 0.88, l * 0.8, 4, 10), m, [0, -l * 0.4, 0]);
    return [one, two];
  };
  const arm = (s: number): Limb & Hand => {
    const base = joint(chest, s * 0.3, 0.38);
    motor(base, 0.075, 0.11, true);
    add(chest, new SphereGeometry(0.112, 32, 18, 0, Math.PI * 2, 0, H * 0.92), shell, [s * 0.302, 0.392, 0], [0, 0, s * -0.42], [1, 0.9, 1.06]); // pauldron
    add(chest, new TorusGeometry(0.111, 0.005, 8, 40), green, [s * 0.306, 0.402, 0], [H, s * -0.42, 0], [1, 1.06, 1]);
    add(base, new SphereGeometry(0.076, 24, 16), dark);
    add(base, turned([0.045, 0.06], [0.062, 0.1], [0.062, 0.2], [0.046, 0.25]), shell);
    add(base, new TorusGeometry(0.0625, 0.0035, 6, 32), rubber, [0, -0.2, 0], [H, 0, 0]);
    add(base, tube(0.036, 0.3), rubber, [0, -0.15, 0]);
    add(base, box(0.012, 0.1, 0.05, 0.005), green, [s * 0.062, -0.15, 0]);
    const mid = joint(base, 0, -UPPER);
    motor(mid, 0.052, 0.085, true);
    add(mid, turned([0.04, 0.045], [0.06, 0.08], [0.056, 0.16], [0.038, 0.235]), shell);
    add(mid, new TorusGeometry(0.0435, 0.008, 8, 28), green, [0, -0.215, 0], [H, 0, 0]);
    add(mid, tube(0.027, 0.27), steel, [0, -0.14, 0]);
    const end = joint(mid, 0, -FORE);
    add(end, new SphereGeometry(0.034, 18, 12), rubber);
    const palm = joint(end);
    add(palm, box(0.092, 0.095, 0.042, 0.018), dark, [0, -0.055, 0]);
    add(palm, box(0.07, 0.06, 0.012, 0.005), shell, [0, -0.052, 0.024]);
    const index = digit(palm, -s * 0.032, -0.102, 0.0135, 0.045);
    add(index[1], new CapsuleGeometry(0.0128, 0.012, 4, 10), neon, [0, -0.036, 0]);
    const rest = joint(palm, 0, -0.102), rest2 = joint(rest, 0, -0.052);
    for (const x of [0, 0.032]) {
      add(rest, new CapsuleGeometry(0.0135, 0.045, 4, 10), dark, [s * x, -0.022, 0]);
      add(rest2, new CapsuleGeometry(0.012, 0.036, 4, 10), dark, [s * x, -0.018, 0]);
    }
    add(palm, new CapsuleGeometry(0.0145, 0.05, 4, 10), dark, [-s * 0.058, -0.062, -0.012], [0.3, 0, -s * 0.55]);
    return { base, mid, end, palm, index, rest: [rest, rest2], a: UPPER, b: FORE, pole: new Vector3(s * 0.62, -0.8, -0.62), back: true };
  };
  const leg = (s: number): Limb => {
    const base = joint(hips, s * 0.13, -0.02);
    motor(base, 0.078, 0.1, true);
    add(base, turned([0.056, 0.055], [0.086, 0.1], [0.082, 0.24], [0.056, 0.37]), shell, [0, 0, 0.004], [0, 0, 0], [0.92, 1, 1.08]);
    add(base, box(0.014, 0.17, 0.06, 0.006), green, [s * 0.077, -0.2, 0.004]);
    add(base, new TorusGeometry(0.0855, 0.004, 6, 36), rubber, [0, -0.13, 0.004], [H, 0, 0], [0.92, 1.08, 1]);
    add(base, box(0.05, 0.12, 0.012, 0.005), dark, [0, -0.21, 0.09], [0.03, 0, 0]);
    for (let i = 0; i < 3; i++) add(base, box(0.03, 0.007, 0.008, 0.002), neon, [0, -0.18 - i * 0.022, 0.098]);
    add(base, tube(0.042, 0.42), rubber, [0, -0.22, 0]);
    add(base, tube(0.011, 0.24, 0.011, 10), steel, [0, -0.28, -0.075], [0.1, 0, 0]); // piston
    const mid = joint(base, 0, -THIGH);
    motor(mid, 0.06, 0.1, true);
    add(mid, box(0.08, 0.09, 0.03, 0.014), shell, [0, 0.005, 0.062]); // knee cap
    add(mid, turned([0.042, 0.055], [0.066, 0.11], [0.06, 0.2], [0.036, 0.36]), shell, [0, 0, -0.006], [0, 0, 0], [0.92, 1, 1.15]);
    add(mid, new TorusGeometry(0.062, 0.004, 6, 36), rubber, [0, -0.17, -0.006], [H, 0, 0], [0.92, 1.15, 1]);
    add(mid, tube(0.03, 0.42), steel, [0, -0.22, 0]);
    add(mid, tube(0.009, 0.2, 0.009, 10), rubber, [0, -0.3, -0.05], [-0.08, 0, 0]);
    const end = joint(mid, 0, -SHIN);
    add(end, tube(0.036, 0.09, 0.036, 20), dark, [0, 0, 0], [0, 0, H]);
    add(end, box(0.105, 0.06, 0.24, 0.028), shell, [0, -0.045, 0.045]);
    add(end, box(0.11, 0.03, 0.09, 0.014), green, [0, -0.05, 0.132]);
    add(end, box(0.118, 0.026, 0.265, 0.012), rubber, [0, -0.087, 0.045]);
    add(end, box(0.12, 0.006, 0.2, 0.002), neon, [0, -0.073, 0.045]);
    return { base, mid, end, a: THIGH, b: SHIN, pole: new Vector3(s * 0.12, 0.12, 1), back: false };
  };
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);

  // Contact shadow under the soles
  const blob = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, "rgba(0,0,0,0.85)"); g.addColorStop(0.5, "rgba(0,0,0,0.35)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const under = new MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
  const spots = [0, 1].map(() => {
    const m = new Mesh(new PlaneGeometry(0.42, 0.62), under);
    m.rotation.x = -H;
    m.renderOrder = -1;
    root.add(m);
    return m;
  });

  for (const [to, byMat] of bins) for (const [m, list] of byMat) {
    const g = mergeGeometries(list);
    list.forEach((x) => x.dispose());
    const mesh = new Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = !(m instanceof MeshBasicMaterial);
    if (m instanceof MeshBasicMaterial) m.side = DoubleSide;
    to.add(mesh);
  }
  bins.clear();

  /* Inverse kinematics: two bones reach a point, the joint bends towards the pole. */
  const dir = new Vector3(), bend = new Vector3(), elbow = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), basis = new Matrix4(), inv = new Matrix4();
  const aim = (g: Object3D, along: Vector3, pole: Vector3, back: boolean) => {
    Y.copy(along).normalize().negate();
    Z.copy(pole).addScaledVector(Y, -pole.dot(Y)).normalize();
    if (back) Z.negate();
    X.crossVectors(Y, Z);
    g.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
  };
  const reach = (l: Limb, target: Vector3) => {
    const d = Math.min(l.a + l.b - 0.004, Math.max(0.12, target.length()));
    dir.copy(target).normalize();
    bend.copy(l.pole).addScaledVector(dir, -l.pole.dot(dir)).normalize();
    const c = (l.a * l.a + d * d - l.b * l.b) / (2 * l.a * d);
    elbow.copy(dir).multiplyScalar(l.a * c).addScaledVector(bend, l.a * Math.sqrt(Math.max(0, 1 - c * c)));
    aim(l.base, elbow, l.pole, l.back);
    const fore = dir.multiplyScalar(d).sub(elbow).clone();
    fore.applyQuaternion(l.base.quaternion.clone().invert());
    aim(l.mid, fore, bend.clone().applyQuaternion(l.base.quaternion.clone().invert()), l.back);
  };

  const j: Joints = { ...REST }, v = Object.fromEntries(KEYS.map((k) => [k, 0])) as Joints;
  let phase = 0, blink = 1800, lookX = 0, lookY = 0, wasAir = 0, gaze = 0, gazeAt = 0, pace = 0.016, eased = 0, odd = false;

  const target = (f: Frame): Joints => {
    const t = { ...REST };
    const s = f.now / 1000;
    const e = f.effort, out = Math.abs(f.speed);
    // Breathing and a slow shift of weight, so it is never frozen.
    const shift = Math.sin(s * 0.7);
    Object.assign(t, { px: shift * 0.02, roll: shift * 0.03, py: -0.012 + Math.sin(s * 1.9) * 0.006, bend: 0.02 + Math.sin(s * 1.9) * 0.012, yaw: f.yaw ?? 0 });
    switch (f.pose) {
      case "wave":
        Object.assign(t, { rhx: 0.24 + Math.sin(s * 8.5) * 0.13, rhy: 0.44, rhz: 0.16, rt: Math.PI * 0.8, ri: 0.05, rc: 0.08, roll: -0.05, px: 0.03, twist: -0.12, brow: 0.35, lhx: 0.09, lhy: -0.4, lhz: 0.1 });
        break;
      case "point": {
        const side = f.dirX >= 0 ? 1 : -1, n = Math.hypot(f.dirX, f.dirY, 0.42);
        const beat = (s * 0.8) % 1, jab = 0.53 + 0.075 * Math.max(0, Math.sin(Math.min(1, beat * 2.4) * Math.PI)); // a push of the finger, then a rest
        const x = (f.dirX / n) * jab, y = (f.dirY / n) * jab, z = (0.42 / n) * jab;
        const near = { x, y, z }, off = { x: side * 0.1, y: -0.4, z: 0.1 }; // the other hand rests on the hip
        const [l, r] = side > 0 ? [off, near] : [near, off];
        Object.assign(t, { lhx: l.x, lhy: l.y, lhz: l.z, rhx: r.x, rhy: r.y, rhz: r.z, yaw: (f.yaw ?? 0) + f.dirX * 0.42, twist: f.dirX * 0.2, roll: -side * 0.04, px: -side * 0.03, brow: 0.2 });
        if (side > 0) Object.assign(t, { ri: 0, rc: 1.5, li: 0.7, lc: 0.8 });
        else Object.assign(t, { li: 0, lc: 1.5, ri: 0.7, rc: 0.8 });
        break;
      }
      case "run": {
        const a = Math.sin(phase * Math.PI * 2), k = Math.min(1, out / 3);
        Object.assign(t, { walk: 1, lean: 0.06 + k * 0.17, bend: 0.05 + k * 0.08, twist: a * 0.16, py: -0.045 - k * 0.03, lhx: 0.02, rhx: -0.02, lhy: -0.44 + k * 0.12, rhy: -0.44 + k * 0.12, lhz: 0.12 - a * (0.12 + k * 0.14), rhz: 0.12 + a * (0.12 + k * 0.14), li: 1.1, ri: 1.1, lc: 1.2, rc: 1.2 });
        break;
      }
      case "push":
        // Shoulders behind the hands, back leg straight: the harder it goes, the lower it gets.
        Object.assign(t, { walk: Math.min(1, out * 4), pin: 1, py: -0.07 - e * 0.11, pz: -0.27 - e * 0.13, lean: 0.16 + e * 0.2, bend: 0.12 + e * 0.14, roll: 0, px: 0, lp: 1, rp: 1, li: 0.08, ri: 0.08, lc: 0.1, rc: 0.1, lfz: -0.06, lfx: -0.13, rfz: -0.62, rfp: 0.5, rfx: 0.14, brow: -0.15 - e * 0.2, open: 1 - e * 0.28, nod: -0.05 });
        break;
      case "pull":
        Object.assign(t, { walk: Math.min(1, out * 4), pin: 1, py: -0.13 - e * 0.09, pz: -0.05 - e * 0.1, lean: -0.1 - e * 0.2, bend: 0.02, roll: 0, px: 0, lp: 0.75, rp: 0.75, li: 1, ri: 1, lc: 1, rc: 1, lfz: 0.32, rfz: -0.05, brow: -0.1, open: 0.85 });
        break;
      case "surf": {
        const w = Math.sin(s * 2.7), w2 = Math.sin(s * 1.7 + 1);
        Object.assign(t, { py: -0.23 + w * 0.02, lean: 0.14, bend: 0.12, roll: w2 * 0.09 + f.sway * 0.12, twist: -0.3, lfx: -0.33, lfz: 0.04, rfx: 0.3, rfz: -0.02, lhx: -0.42, lhy: 0.02 + w * 0.12, lhz: 0.2, rhx: 0.4, rhy: -0.08 - w * 0.12, rhz: 0.05, li: 0.15, ri: 0.15, lc: 0.25, rc: 0.25, brow: 0.3 });
        break;
      }
      case "sit": {
        const w = Math.sin(s * 2.1) * 0.09;
        Object.assign(t, { yaw: -0.45, lean: -0.04, bend: 0.08, px: 0, py: 0, lfx: -0.14, lfy: 0.44, lfz: 0.42 + w, lfp: 0.25, rfx: 0.14, rfy: 0.44, rfz: 0.42 - w, rfp: 0.25, lhx: -0.09, lhy: -0.5, lhz: 0.02, rhx: 0.09, rhy: -0.5, rhz: 0.02 });
        if (f.talking) Object.assign(t, { rhx: 0.24 + Math.sin(s * 8) * 0.12, rhy: 0.42, rhz: 0.16, rt: Math.PI * 0.8, ri: 0.05, rc: 0.08, brow: 0.35 });
        break;
      }
      case "jump":
        Object.assign(t, { py: 0.02, lean: 0.12, bend: 0.1, lfy: 0.34, lfz: 0.14, lfp: 0.4, rfy: 0.2, rfz: -0.2, rfp: 0.8, lhx: -0.32, lhy: 0.16, lhz: 0.2, rhx: 0.32, rhy: 0.04, rhz: 0.16, brow: 0.45, open: 1.1 });
        break;
      case "vibe": {
        // One hand on the headphones, the other rides the beat.
        const b = s * 4.4, d = Math.abs(Math.sin(b)), c = Math.sin(b);
        Object.assign(t, { py: -0.03 - d * 0.05, px: c * 0.045, roll: c * 0.07, twist: c * 0.12, rhx: 0.03, rhy: 0.33, rhz: 0.1, ri: 0.3, rc: 0.35, lhx: -0.2, lhy: -0.12 - d * 0.14, lhz: 0.32, lc: 0.4, li: 0.2, nod: 0.16 * d, brow: 0.2, lfp: c > 0 ? c * 0.35 : 0, open: 0.9 });
        break;
      }
    }
    return t;
  };

  /** Where a walking foot is: planted and sliding back with the ground, then lifted forward. */
  const stepAt = (p: number, stride: number, duty: number, lift: number) => {
    const q = ((p % 1) + 1) % 1;
    if (q < duty) {
      const u = q / duty;
      return { z: stride * (0.5 - u), y: 0, p: Math.max(0, u - 0.62) * 1.5 };
    }
    const u = (q - duty) / (1 - duty), m = u * u * (3 - 2 * u);
    return { z: stride * (m - 0.5), y: Math.sin(u * Math.PI) * lift, p: 0.57 * (1 - u) - 0.25 * Math.sin(u * Math.PI) };
  };
  const hand = new Vector3(), foot = new Vector3(), wall = new Vector3();
  const quat = root.quaternion.clone();

  return {
    draw(f) {
      const out = Math.abs(f.speed), dt = f.dt;
      // On a device that can't keep up, drop the shadow and resolution, then every other frame.
      pace += (dt - pace) * 0.025;
      if (pace > 0.026 && eased < 2) {
        eased++;
        pace = 0.016;
        sun.castShadow = false;
        gl.setPixelRatio(Math.min(devicePixelRatio, eased > 1 ? 1 : 1.5));
      }
      odd = !odd;
      const work = f.pose === "push" || f.pose === "pull";
      const stride = work ? 0.36 + Math.min(0.12, out * 0.06) : Math.min(0.86, 0.26 + out * 0.17), duty = work ? 0.6 : Math.max(0.36, 0.62 - out * 0.07);
      phase += (Math.max(-6, Math.min(6, f.speed)) * dt * duty) / stride;
      const t = target(f);
      if (wasAir > 0.12 && f.air <= 0.12) v.py -= 2.1; // the landing sinks into the knees
      wasAir = f.air;
      const w = f.pose === "jump" ? 17 : f.pose === "run" || f.pose === "vibe" ? 20 : f.pose === "wave" ? 16 : 12.5, z = 0.68;
      for (let n = 0; n < 2; n++) for (const k of KEYS) {
        v[k] += ((t[k] - j[k]) * w * w - 2 * z * w * v[k]) * (dt / 2);
        j[k] += v[k] * (dt / 2);
      }
      lookX += (f.lookX - lookX) * (1 - Math.exp(-dt * 10));
      lookY += (f.lookY - lookY) * (1 - Math.exp(-dt * 10));
      if (f.now > gazeAt) { gaze = (Math.random() - 0.5) * 0.24; gazeAt = f.now + 900 + Math.random() * 2200; } // small eye movements

      const go = Math.max(0, Math.min(1, j.walk));
      const bob = go * (Math.abs(Math.cos(phase * Math.PI * 2)) - 0.5) * (work ? 0.02 : 0.045);
      root.rotation.y = j.yaw;
      hips.position.set(j.px, HIP + j.py + bob, j.pz);
      hips.rotation.set(j.lean, 0, j.roll);
      chest.rotation.set(j.bend, j.twist, -j.roll * 1.5 - f.sway * 0.14);
      root.updateMatrixWorld(true);

      // Feet
      inv.copy(hips.matrixWorld).invert();
      ([[legL, j.lfx, j.lfy, j.lfz, j.lfp, v.lfz + v.lfx, 0], [legR, j.rfx, j.rfy, j.rfz, j.rfp, v.rfz + v.rfx, 0.5]] as const).forEach(([l, x, y, zz, p, moving, o], i) => {
        const g = stepAt(phase + o, stride, duty, work ? 0.08 : 0.1 + Math.min(0.2, out * 0.06));
        const mid = f.pose === "push" ? -0.42 : f.pose === "pull" ? 0.16 : -0.03;
        const fy = Math.max(0, y) * (1 - go) + g.y * go + Math.min(0.09, Math.abs(moving) * 0.05) * (1 - go), fz = zz * (1 - go) + (g.z + mid) * go, fp = p * (1 - go) + g.p * go;
        foot.set(x * (1 - go * 0.35), fy + ANKLE + Math.max(0, fp) * 0.1, fz);
        spots[i].position.set(foot.x, 0.002, fz + 0.05);
        spots[i].scale.setScalar(Math.max(0.001, 1 - fy * 2.4));
        l.end.quaternion.setFromAxisAngle(X.set(1, 0, 0), Math.max(-0.4, Math.min(1.2, fp)));
        const world = l.end.quaternion.clone().premultiply(root.quaternion);
        foot.applyMatrix4(root.matrixWorld).applyMatrix4(inv).sub(l.base.position);
        reach(l, foot);
        l.base.updateMatrixWorld(true);
        l.end.quaternion.copy(world.premultiply(l.mid.getWorldQuaternion(quat).invert()));
      });
      under.opacity = Math.max(0, 1 - f.air * 3) * (f.pose === "sit" ? 0 : 1);

      // Hands: held out from the shoulder, or pinned to the thing being moved
      chest.updateMatrixWorld(true);
      inv.copy(chest.matrixWorld).invert();
      const pin = Math.max(0, Math.min(1, j.pin));
      ([[armL, -1, j.lhx, j.lhy, j.lhz, j.lp, j.lt, j.li, j.lc], [armR, 1, j.rhx, j.rhy, j.rhz, j.rp, j.rt, j.ri, j.rc]] as const).forEach(([a, s, x, y, zz, palm, roll, one, rest]) => {
        hand.set(x, y, zz);
        wall.set(s * 0.17, HIP + 0.29 + s * 0.03, REACH - 0.05).applyMatrix4(root.matrixWorld).applyMatrix4(inv).sub(a.base.position);
        hand.lerp(wall, pin);
        reach(a, hand);
        a.palm.rotation.set(-1.25 * palm, roll, 0);
        a.index.forEach((g, i) => (g.rotation.x = one * (i ? 1.15 : 0.9)));
        a.rest.forEach((g, i) => (g.rotation.x = rest * (i ? 1.1 : 0.95)));
      });

      // The head finds its subject whatever the body is doing.
      const turned_ = j.yaw + j.twist, face = Math.max(-1.25, Math.min(1.25, lookX * 0.9 - turned_));
      head.rotation.set(lookY * 0.42 + j.nod - (j.lean + j.bend) * 0.75, face, -j.roll * 0.3 + face * 0.05);
      iris.position.x = lookX * 0.014 + gaze * 0.05;
      iris.position.y = -lookY * 0.012;
      iris.scale.setScalar(1 + (f.talking ? 0.05 : 0) + (j.open - 1) * 0.2);
      if (f.now > blink + 170) blink = f.now + 1900 + (f.now % 2600);
      const shut = f.now > blink ? 1 - Math.abs((f.now - blink) / 85 - 1) : 0;
      const lid = Math.max(shut, Math.max(0, 1 - j.open) * 0.9);
      lids[0](0.086 - lid * 0.086);
      lids[1](0.096 - Math.max(shut, lid * 0.5) * 0.096);
      flag.rotation.x = -0.12 - j.brow * 0.9 + shut * 0.12;
      meter.forEach((m, i) => {
        const say = f.talking ? 0.5 + Math.abs(Math.sin(f.now / 61 + i * 1.9) * Math.cos(f.now / 147 + i)) * (1.9 - Math.abs(i - 3) * 0.32) : 0.42;
        m.scale.y += (say - m.scale.y) * 0.4;
      });
      tally.scale.setScalar(f.now % 1400 < 900 ? 1 : 0.55);
      if (eased < 2 || odd) gl.render(scene, cam);
    },
    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        (o.material as MeshBasicMaterial).map?.dispose();
        (o.material as Material).dispose();
      });
      wear.dispose();
      env.dispose();
      pmrem.dispose();
      gl.dispose();
    },
  };
}
