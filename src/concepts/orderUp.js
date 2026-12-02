// Pure helpers for the "Order up" concept: no DOM, so the node tests cover
// them directly. Lengths are in pixels and angles in degrees.

export const clamp01 = (value) => Math.min(1, Math.max(0, value));
export const smooth = (t) => t * t * (3 - 2 * t);
const mix = (from, to, t) => from + (to - from) * t;

// 0 to 1, always the same for the same seed.
export function noise(seed) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// The roll gets thinner as its paper is used: the area of its end is the
// length of paper still on it.
export const ROLL = 58;
export const rollRadius = (used) => ROLL * Math.sqrt(clamp01(1 - used));

// Seven boards, for the seven sites that became one. The bottom one comes off
// first. Each swings from its last nail, drops, and lies on the pile.
export const BOARDS = 7;
export function boardPose(i, progress, drop) {
  const order = BOARDS - 1 - i;
  const t = clamp01((progress - order * 0.1) / 0.4);
  const side = noise(i + 2) > 0.5 ? 1 : -1;
  const swing = smooth(clamp01(t / 0.35));
  const fall = clamp01((t - 0.25) / 0.75) ** 2;
  const lean = (noise(i + 9) - 0.5) * 5;
  return {
    x: mix(0, (noise(i + 4) - 0.5) * 50, fall),
    y: fall * (drop - order * 7),
    z: 10 + 60 * Math.sin(Math.PI * fall),
    tip: 66 * smooth(fall),
    turn: mix(lean + side * 9 * swing, (noise(i + 6) - 0.5) * 16, fall),
  };
}

// The green: plates that start flat on the page, as contour lines on a map,
// and rise into a hill. Each is smaller than the one under it.
export const PLATES = 7;
export const STEP = 17;
export function contour(level) {
  const size = 280 - level * 33;
  const points = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    const r = size * (0.9 + 0.07 * Math.cos(2 * a + 0.6) + 0.04 * Math.cos(3 * a + 2));
    return `${(300 + level * 4 + r * Math.cos(a)).toFixed(1)} ${(300 - level * 3 + r * 0.86 * Math.sin(a)).toFixed(1)}`;
  });
  return `M${points.join('L')}Z`;
}

// Atkinson dithering: grey values (0 to 255) to only black and white, the way
// a receipt printer draws a picture.
export function dither(grey, width, height) {
  const out = Float32Array.from(grey);
  const near = [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = y * width + x;
      const dot = out[at] < 128 ? 0 : 255;
      const spread = (out[at] - dot) / 8;
      out[at] = dot;
      for (const [dx, dy] of near) {
        if (x + dx >= 0 && x + dx < width && y + dy < height) out[at + dy * width + dx] += spread;
      }
    }
  }
  return out;
}
