import {
  ACESFilmicToneMapping, CircleGeometry, Color, DirectionalLight, Euler, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  PerspectiveCamera, PMREMGenerator, Quaternion, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer,
} from "three";
import { studio } from "./wordmark-scene";

export type Ball = { draw: (s: { dx: number; dy: number; r: number; lookX: number; lookY: number; settle: number; now: number }) => void; dispose: () => void };

/** The guide's body: a glossy neon ball with dark seams and a camera lens for an eye. */
export function makeBall(canvas: HTMLCanvasElement): Ball {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 1;
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.setSize(canvas.clientWidth, canvas.clientHeight, false);
  const scene = new Scene();
  const pmrem = new PMREMGenerator(gl);
  const env = pmrem.fromScene(studio(), 0.03);
  scene.environment = env.texture;
  const cam = new PerspectiveCamera(24, 1, 0.1, 30);
  cam.position.z = 5.5;
  const sun = new DirectionalLight("#eafff2", 1.5);
  sun.position.set(-1.2, 2, 2.4);
  scene.add(sun);

  const body = new Group();
  const groove = new MeshStandardMaterial({ color: "#02180c", roughness: 0.6 });
  const steel = new MeshStandardMaterial({ color: "#eafff2", metalness: 1, roughness: 0.18 });
  const shell = new Mesh(new SphereGeometry(1, 56, 40), new MeshPhysicalMaterial({ color: "#0dc455", metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, emissive: "#04602b", emissiveIntensity: 0.55 }));
  const seam = new TorusGeometry(0.995, 0.034, 10, 90);
  const s1 = new Mesh(seam, groove);
  s1.rotation.y = Math.PI / 2;
  const s2 = new Mesh(seam, groove);
  s2.rotation.x = Math.PI / 2;
  body.add(shell, s1, s2);
  const eye = new Group();
  const disc = (r: number, z: number, color: string, k = 1) => {
    const m = new Mesh(new CircleGeometry(r, 48), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k) }));
    m.position.z = z;
    return m;
  };
  const rim = new Mesh(new TorusGeometry(0.52, 0.085, 16, 60), steel);
  rim.position.z = 0.92;
  const glint = disc(0.085, 1.0, "#ffffff", 1.6);
  glint.position.set(-0.13, 0.15, 1.06);
  eye.add(rim, disc(0.5, 1.01, "#010302"), disc(0.36, 1.02, "#eafff2", 1.5), disc(0.3, 1.03, "#0b8f45"), disc(0.2, 1.045, "#010302"), glint);
  body.add(eye);
  scene.add(body);

  const roll = new Quaternion(), want = new Quaternion(), axis = new Vector3(), e = new Euler();
  let blink = 2500;
  return {
    draw({ dx, dy, r, lookX, lookY, settle, now }) {
      const d = Math.hypot(dx, dy);
      if (d > 0.01) {
        axis.set(-dy === 0 ? 0 : dy / d, dx / d, 0); // screen y points down
        roll.setFromAxisAngle(axis.set(dy / d, dx / d, 0), d / r);
        body.quaternion.premultiply(roll);
      }
      // Once it slows down it turns its eye to whatever it is pointing out.
      want.setFromEuler(e.set(lookY * 0.75, lookX * 0.95, 0));
      body.quaternion.slerp(want, settle);
      if (now > blink + 170) blink = now + 2200 + (now % 2700);
      const b = now > blink ? Math.abs((now - blink) / 85 - 1) : 1;
      eye.scale.y = 0.08 + 0.92 * b;
      gl.render(scene, cam);
    },
    dispose() {
      env.dispose();
      pmrem.dispose();
      gl.dispose();
    },
  };
}
