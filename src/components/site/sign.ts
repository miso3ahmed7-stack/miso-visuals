import type { Box } from "./gl";

/** What blender/sign.py printed about the last scene: where its camera, screens and letters are. Units are metres on the set; letters are parts of the frame. */
export type Sign = { D: number; W: number; H: number; zc: number; SY: number; eye: number; sw: number; sh: number; /** x, depth, height, turn */ screens: [number, number, number, number][]; /** middle x and y, width, height */ letters: [number, number, number, number][]; spots: Float32Array; /** The underscore. */ green: number; /** Left, right, top and foot of the name. */ span: [number, number, number, number]; floor: number; /** The screens end above this line. */ pane: number; /** The part of the frame the pictures of the letters hold. */ crop: Box };
const sign = (s: Omit<Sign, "spots" | "green" | "span" | "floor"> & { green: number }): Sign => {
  const l = s.letters, span: Sign["span"] = [Math.min(...l.map((a) => a[0] - a[2] / 2)), Math.max(...l.map((a) => a[0] + a[2] / 2)), Math.min(...l.map((a) => a[1] - a[3] / 2)), Math.max(...l.map((a) => a[1] + a[3] / 2))];
  return { ...s, spots: new Float32Array(l.flat()), span, floor: span[3] };
};
export const SIGN = {
  wide: sign({ D: 12, W: 13, H: 7.3125, zc: 0.62, SY: 5.2, eye: 0.5752, sw: 2.4187, sh: 4.3, green: 4, pane: 0.5429, crop: [0, 0.5022, 1, 0.1878],
    screens: [[-7.7704, 4.1762, 3.15, -0.262], [-5.2134, 4.7435, 3.15, -0.1747], [-2.6167, 5.0857, 3.15, -0.0873], [0.0, 5.2, 3.15, 0.0], [2.6167, 5.0857, 3.15, 0.0873], [5.2134, 4.7435, 3.15, 0.1747], [7.7704, 4.1762, 3.15, 0.262]],
    letters: [[0.1027, 0.5972, 0.0984, 0.1256], [0.1756, 0.5972, 0.0238, 0.1256], [0.2343, 0.5963, 0.075, 0.1274], [0.3169, 0.5961, 0.0793, 0.1278], [0.3976, 0.6453, 0.0802, 0.0288], [0.4772, 0.5972, 0.0794, 0.1256], [0.5368, 0.5972, 0.0238, 0.1256], [0.5956, 0.5963, 0.075, 0.1274], [0.678, 0.5969, 0.0755, 0.1262], [0.7638, 0.5971, 0.0839, 0.1258], [0.8386, 0.5972, 0.0555, 0.1256], [0.9088, 0.5963, 0.075, 0.1274]] }),
  tall: sign({ D: 11, W: 4.55, H: 9.846, zc: 0.9, SY: 4.5, eye: 0.5086, sw: 2.8406, sh: 5.05, green: 11, pane: 0.4369, crop: [0, 0.428, 1, 0.2021],
    screens: [[-6.0581, 3.882, 4.475, -0.2033], [-3.0447, 4.3451, 4.475, -0.1017], [0.0, 4.5, 4.475, 0.0], [3.0447, 4.3451, 4.475, 0.1017], [6.0581, 3.882, 4.475, 0.2033]],
    letters: [[0.1193, 0.5712, 0.1399, 0.0575], [0.2244, 0.5712, 0.042, 0.0575], [0.3279, 0.5708, 0.1321, 0.0584], [0.4732, 0.5711, 0.1331, 0.0578], [0.6245, 0.5712, 0.1479, 0.0576], [0.7563, 0.5712, 0.0979, 0.0575], [0.8802, 0.5708, 0.1321, 0.0584], [0.1707, 0.4975, 0.2306, 0.0765], [0.3415, 0.4975, 0.0559, 0.0765], [0.4792, 0.497, 0.1757, 0.0776], [0.6729, 0.4969, 0.1859, 0.0779], [0.8619, 0.5268, 0.1879, 0.0176]] }),
} as const;

/** What blender/desk.py printed about the opening: the seat is at the origin, the great screen ten metres away. `desk` is how far the desk is. */
export type Seat = { D: number; W: number; H: number; zc: number; eye: number; desk: number; /** x, distance, height, turn, height of the picture */ screens: [number, number, number, number, number][]; /** The part of the frame the pictures of the desk hold. */ crop: Box; /** Where there is room to stand on it. */ stand: number; /** The foot of its display. */ show: number };
export const SEAT: Record<"wide" | "tall", Seat> = {
  wide: { D: 10, W: 11.55, H: 6.497, zc: 1.42, eye: 0.54, desk: 2.02, crop: [0, 0.62, 1, 0.38], stand: 0.865, show: 0.82, screens: [[-7.9127, 6.6412, 2.2, -0.8029, 3.7], [-5.6654, 8.4288, 2.2, -0.5411, 3.7], [-3.032, 9.5739, 2.2, -0.2793, 3.7], [0, 10, 2.395, 0, 4.25], [3.032, 9.5739, 2.2, 0.2793, 3.7], [5.6654, 8.4288, 2.2, 0.5411, 3.7], [7.9127, 6.6412, 2.2, 0.8029, 3.7]] },
  tall: { D: 10, W: 4.7, H: 10.17, zc: 1.42, eye: 0.585, desk: 2.25, crop: [0, 0.63, 1, 0.37], stand: 0.73, show: 0.728, screens: [[-4.9939, 8.8011, 2.75, -0.4712, 3.7], [-2.5305, 9.705, 2.75, -0.2321, 3.7], [0, 10, 3.02, 0, 4.5], [2.5305, 9.705, 2.75, 0.2321, 3.7], [4.9939, 8.8011, 2.75, 0.4712, 3.7]] },
};
