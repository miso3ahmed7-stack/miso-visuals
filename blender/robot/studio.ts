import { BoxGeometry, Color, Mesh, MeshBasicMaterial, Scene } from "three";

/** A dark studio with a few strip lights: this is what the metal reflects. */
export function studio() {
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
