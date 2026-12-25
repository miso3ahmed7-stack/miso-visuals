import {
  ACESFilmicToneMapping, CapsuleGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, Group, type Material, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Scene, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, WebGLRenderer,
  type BufferGeometry, type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { studio } from "./wordmark-scene";

export type Pose = "idle" | "wave" | "point" | "run" | "surf" | "push" | "sit" | "jump" | "dance";
export type Frame = {
  pose: Pose; /** Pointing direction, y up. */ dirX: number; dirY: number; /** px per second */ vx: number;
  lookX: number; lookY: number; talking: boolean; now: number; dt: number;
};
export type Actor = { draw: (f: Frame) => void; dispose: () => void };

/** Every joint the poses drive. Arms and legs hang along -y; a positive z turn swings a limb towards +x. */
const REST = {
  yaw: 0, lean: 0, tilt: 0, rise: 0,
  aLx: 0, aLz: -0.22, eL: -0.25, aRx: 0, aRz: 0.22, eR: -0.25,
  lLx: 0, lLz: -0.05, kL: 0, lRx: 0, lRz: 0.05, kR: 0,
  finger: 0, brow: 0, open: 1,
};
type Joints = typeof REST;

/**
 * The guide: a little director whose head is a cinema camera, wearing an editor's headphones.
 * Built from primitives, posed in code, so there is no model file to download.
 */
export function makeActor(canvas: HTMLCanvasElement): Actor {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.toneMapping = ACESFilmicToneMapping;
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.setSize(canvas.clientWidth, canvas.clientHeight, false);
  const scene = new Scene();
  const pmrem = new PMREMGenerator(gl);
  const env = pmrem.fromScene(studio(), 0.03);
  scene.environment = env.texture;
  scene.environmentIntensity = 1.15;
  const cam = new PerspectiveCamera(22, 1, 0.1, 40);
  cam.position.set(0, 0.5, 8.3);
  cam.lookAt(0, 0.13, 0);
  const sun = new DirectionalLight("#f4fff8", 2.4);
  sun.position.set(-1.6, 2.4, 3);
  const rim = new DirectionalLight("#1fff7a", 3);
  rim.position.set(2.2, 1, -2.4);
  scene.add(sun, rim);

  const green = new MeshPhysicalMaterial({ color: "#0fc958", metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 });
  const black = new MeshPhysicalMaterial({ color: "#0b1410", metalness: 0.5, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const glass = new MeshPhysicalMaterial({ color: "#020403", metalness: 0.2, roughness: 0.06, clearcoat: 1 });
  const steel = new MeshStandardMaterial({ color: "#eafff2", metalness: 1, roughness: 0.2 });
  const flat = (c: string, k = 1) => new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) });
  const neon = flat("#1fff7a");
  neon.toneMapped = false; // keep it the exact brand green

  const add = (to: Object3D, g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(g, m);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };
  const joint = (to: Object3D, x: number, y: number, z = 0) => {
    const g = new Group();
    g.position.set(x, y, z);
    to.add(g);
    return g;
  };

  const root = new Group();
  scene.add(root);
  const hips = joint(root, 0, -0.55);
  add(hips, new RoundedBoxGeometry(0.5, 0.24, 0.4, 4, 0.1), black);
  const chest = joint(hips, 0, 0.1);
  add(chest, new RoundedBoxGeometry(0.76, 0.66, 0.5, 5, 0.17), green, 0, 0.36);
  add(chest, new RoundedBoxGeometry(0.46, 0.34, 0.06, 4, 0.03), glass, 0, 0.4, 0.235);
  // Playhead badge on the chest
  const head2d = new Shape();
  head2d.moveTo(-0.07, 0.08); head2d.lineTo(0.07, 0.08); head2d.lineTo(0.07, 0); head2d.lineTo(0, -0.07); head2d.lineTo(-0.07, 0);
  add(chest, new ShapeGeometry(head2d), neon, 0, 0.42, 0.268);
  add(chest, new CylinderGeometry(0.13, 0.15, 0.14, 20), black, 0, 0.74);

  const head = joint(chest, 0, 0.8);
  add(head, new RoundedBoxGeometry(1.14, 0.86, 0.78, 6, 0.24), green, 0, 0.4);
  add(head, new RoundedBoxGeometry(0.94, 0.68, 0.14, 5, 0.06), glass, 0, 0.4, 0.345);
  // Lens for an eye
  const lens = joint(head, 0, 0.485, 0.41);
  lens.scale.setScalar(0.88);
  const barrel = add(lens, new CylinderGeometry(0.275, 0.295, 0.16, 40, 1, true), steel, 0, 0, 0.05);
  barrel.rotation.x = Math.PI / 2;
  add(lens, new TorusGeometry(0.275, 0.03, 12, 48), steel, 0, 0, 0.13);
  const eye = joint(lens, 0, 0, 0.1);
  add(eye, new CircleGeometry(0.262, 40), flat("#010302"));
  const iris = joint(eye, 0, 0, 0.005);
  add(iris, new CircleGeometry(0.2, 40), neon);
  add(iris, new CircleGeometry(0.155, 40), flat("#07863d"), 0, 0, 0.004);
  add(iris, new CircleGeometry(0.1, 32), flat("#010302"), 0, 0, 0.008);
  add(iris, new CircleGeometry(0.045, 20), flat("#ffffff", 1.6), -0.075, 0.08, 0.012);
  const brow = add(head, new CapsuleGeometry(0.026, 0.3, 4, 10), neon, 0, 0.8, 0.44);
  const mouth = add(head, new TorusGeometry(0.105, 0.021, 8, 24, Math.PI), neon, 0, 0.2, 0.432);
  mouth.rotation.z = Math.PI;
  // Headphones and a tally light
  for (const s of [-1, 1]) {
    const cup = add(head, new CylinderGeometry(0.25, 0.25, 0.16, 32), black, s * 0.63, 0.4);
    cup.rotation.z = Math.PI / 2;
    const ring = add(head, new TorusGeometry(0.16, 0.022, 10, 36), neon, s * 0.715, 0.4);
    ring.rotation.y = Math.PI / 2;
  }
  add(head, new TorusGeometry(0.66, 0.055, 10, 40, Math.PI), black, 0, 0.4);
  add(head, new CylinderGeometry(0.018, 0.018, 0.16, 8), steel, 0.3, 1.02);
  const tally = add(head, new SphereGeometry(0.06, 16, 12), neon, 0.3, 1.12);

  const arm = (s: number) => {
    const shoulder = joint(chest, s * 0.45, 0.58);
    add(shoulder, new SphereGeometry(0.135, 20, 16), black);
    add(shoulder, new CapsuleGeometry(0.075, 0.2, 6, 14), black, 0, -0.18);
    const elbow = joint(shoulder, 0, -0.34);
    add(elbow, new CapsuleGeometry(0.115, 0.15, 6, 16), green, 0, -0.14);
    const hand = joint(elbow, 0, -0.35);
    add(hand, new SphereGeometry(0.135, 20, 16), black);
    const finger = add(hand, new CapsuleGeometry(0.048, 0.17, 5, 10), neon, 0, -0.18);
    return { shoulder, elbow, finger };
  };
  const leg = (s: number) => {
    const hip = joint(hips, s * 0.17, -0.08);
    add(hip, new CapsuleGeometry(0.085, 0.12, 6, 14), black, 0, -0.12);
    const knee = joint(hip, 0, -0.25);
    add(knee, new CapsuleGeometry(0.112, 0.09, 6, 14), green, 0, -0.12);
    add(knee, new RoundedBoxGeometry(0.25, 0.15, 0.38, 4, 0.065), black, 0, -0.3, 0.06);
    add(knee, new RoundedBoxGeometry(0.255, 0.035, 0.385, 2, 0.015), neon, 0, -0.37, 0.06);
    return { hip, knee };
  };
  const L = arm(-1), Rt = arm(1), lL = leg(-1), lR = leg(1);

  const j: Joints = { ...REST };
  let stride = 0, blink = 1800, lookX = 0, lookY = 0;
  const pointAt = (t: Joints, x: number, y: number, amount = 1) => {
    // Use the near arm, straight, with one finger out.
    const a = Math.atan2(x, -y) * amount;
    if (x >= 0) { t.aRz = Math.max(0.15, a); t.eR = 0; t.aLz = -0.55; t.eL = -1.5; t.aLx = 0.2; }
    else { t.aLz = Math.min(-0.15, a); t.eL = 0; t.aRz = 0.55; t.eR = -1.5; t.aRx = 0.2; }
    t.finger = x >= 0 ? 1 : -1;
    t.yaw = x * 0.45;
  };
  const target = (f: Frame): Joints => {
    const t = { ...REST };
    const s = f.now / 1000;
    const way = Math.sign(f.vx) || 1;
    t.rise = Math.sin(s * 2.4) * 0.018;
    switch (f.pose) {
      case "wave": t.aRz = 2.55 + Math.sin(s * 9) * 0.28; t.eR = -0.15; t.tilt = -0.06; t.brow = 0.05; break;
      case "point": pointAt(t, f.dirX, f.dirY); t.rise += Math.abs(Math.sin(s * 3.2)) * 0.03; break;
      case "run": {
        const c = Math.sin(stride), d = Math.cos(stride);
        Object.assign(t, { yaw: way * 1.15, lean: 0.24, lLx: c * 0.95, lRx: -c * 0.95, kL: Math.max(0, d) * 1.25, kR: Math.max(0, -d) * 1.25, aLx: -c * 1.05, aRx: c * 1.05, eL: -1.35, eR: -1.35, aLz: -0.12, aRz: 0.12, rise: Math.abs(d) * 0.07 });
        break;
      }
      case "surf": {
        const w = Math.sin(s * 3.1);
        Object.assign(t, { yaw: 0.75, lean: 0.12, tilt: w * 0.1, lLx: -0.55, kL: 0.95, lRx: 0.1, kR: 0.75, lLz: -0.32, lRz: 0.34, aLz: -1.45 - w * 0.25, aRz: 1.45 - w * 0.25, eL: -0.15, eR: -0.15, rise: -0.13, brow: 0.06 });
        break;
      }
      case "push": {
        const c = Math.sin(stride);
        Object.assign(t, { yaw: -1.2, lean: 0.42, aLx: -1.65, aRx: -1.65, eL: -0.12, eR: -0.12, aLz: -0.08, aRz: 0.08, lLx: 0.35 + c * 0.6, lRx: 0.35 - c * 0.6, kL: Math.max(0, Math.cos(stride)) * 0.9 + 0.15, kR: Math.max(0, -Math.cos(stride)) * 0.9 + 0.15, brow: -0.05, open: 0.72 });
        break;
      }
      case "sit": Object.assign(t, { yaw: -0.4, lLx: -1.42, lRx: -1.42, kL: 1.25 + Math.sin(s * 2.6) * 0.3, kR: 1.25 - Math.sin(s * 2.6) * 0.3, lLz: -0.12, lRz: 0.12, aLz: -0.35, aRz: 2.4 + Math.sin(s * 8) * (f.talking ? 0.3 : 0.05), eR: -0.2, rise: 0.02 });
        if (!f.talking) { t.aRz = 0.35; t.eR = -0.3; }
        break;
      case "jump": Object.assign(t, { yaw: Math.max(-0.7, Math.min(0.7, f.vx / 500)), aLz: -2.5, aRz: 2.5, eL: -0.2, eR: -0.2, lLx: -0.85, kL: 1.3, lRx: -0.35, kR: 1.05, brow: 0.08, open: 1.12 }); break;
      case "dance": {
        const b = s * 5.2;
        Object.assign(t, { tilt: Math.sin(b) * 0.13, rise: Math.abs(Math.sin(b)) * 0.1, aLz: -1.5 - Math.sin(b) * 0.95, aRz: 1.5 - Math.sin(b) * 0.95, eL: -0.6, eR: -0.6, lLx: Math.max(0, Math.sin(b)) * -0.5, kL: Math.max(0, Math.sin(b)) * 0.8, lRx: Math.max(0, -Math.sin(b)) * -0.5, kR: Math.max(0, -Math.sin(b)) * 0.8, brow: 0.05 });
        break;
      }
    }
    return t;
  };

  return {
    draw(f) {
      stride += f.dt * Math.min(17, 6 + Math.abs(f.vx) / 45);
      const t = target(f);
      const ease = 1 - Math.exp(-f.dt * (f.pose === "run" || f.pose === "push" ? 22 : 11));
      for (const k of Object.keys(j) as (keyof Joints)[]) j[k] += (t[k] - j[k]) * ease;
      lookX += (f.lookX - lookX) * (1 - Math.exp(-f.dt * 9));
      lookY += (f.lookY - lookY) * (1 - Math.exp(-f.dt * 9));

      root.rotation.y = j.yaw;
      root.position.y = j.rise;
      hips.rotation.set(j.lean * 0.45, 0, j.tilt);
      chest.rotation.set(j.lean * 0.55, 0, 0);
      L.shoulder.rotation.set(j.aLx, 0, j.aLz);
      Rt.shoulder.rotation.set(j.aRx, 0, j.aRz);
      L.elbow.rotation.x = j.eL;
      Rt.elbow.rotation.x = j.eR;
      lL.hip.rotation.set(j.lLx, 0, j.lLz);
      lR.hip.rotation.set(j.lRx, 0, j.lRz);
      lL.knee.rotation.x = j.kL;
      lR.knee.rotation.x = j.kR;
      Rt.finger.scale.setScalar(Math.max(0.001, j.finger));
      L.finger.scale.setScalar(Math.max(0.001, -j.finger));
      // The head finds its subject whatever the body is doing.
      head.rotation.set(lookY * 0.5 - j.lean * 0.9, Math.max(-1.1, Math.min(1.1, lookX * 0.85 - j.yaw * 0.8)), -j.tilt * 0.7);
      iris.position.x = lookX * 0.055;
      iris.position.y = -lookY * 0.05;
      if (f.now > blink + 170) blink = f.now + 1900 + (f.now % 2600);
      const b = f.now > blink ? Math.abs((f.now - blink) / 85 - 1) : 1;
      iris.scale.set(1, (0.06 + 0.94 * b) * Math.min(1.1, j.open), 1);
      brow.position.y = 0.795 + j.brow - (1 - b) * 0.05;
      brow.rotation.z = Math.PI / 2 + lookX * 0.12;
      const say = f.talking ? 0.55 + Math.abs(Math.sin(f.now / 74) * Math.cos(f.now / 173)) * 1.15 : 1;
      mouth.scale.set(f.talking ? 0.85 : 1, say, 1);
      tally.scale.setScalar(0.85 + 0.3 * Math.abs(Math.sin(f.now / 420)));
      gl.render(scene, cam);
    },
    dispose() {
      scene.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
      env.dispose();
      pmrem.dispose();
      gl.dispose();
    },
  };
}
