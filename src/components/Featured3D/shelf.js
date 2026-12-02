// Pure helpers for the shelf of project cases: no DOM, so the node tests
// cover them directly. Lengths are in pixels and angles in degrees.
//
// "Along" is the direction the cases are lined up in: left to right, or top
// to bottom when the shelf stands upright on phones.

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const radians = (degrees) => (degrees * Math.PI) / 180;

// How far a case is turned when it is not the open one.
export const TURN = 80;
// The most a case opens when the pointer is over it.
export const NUDGE = 9;
// Narrower than this, the shelf stands upright.
export const UPRIGHT_BELOW = 700;
// The wave at its strongest: how far a case rises, and how far it rolls.
const LIFT = 22;
const ROLL = 2.2;
const STEP = 1.15;

// rowProgress() values: where the first case starts to open, and is open.
export const OPEN_FROM = 0.6;
export const OPEN_TO = 0.12;

export function openAmount(progress) {
  const t = clamp((OPEN_FROM - progress) / (OPEN_FROM - OPEN_TO), 0, 1);
  return t * t * (3 - 2 * t);
}

// The space a case takes up along the shelf at a given angle. Cases are laid
// out with exactly this much room each, so they can never cut into each other.
export function spaceFor(along, depth, angle) {
  return along * Math.cos(radians(angle)) + depth * Math.sin(radians(Math.abs(angle)));
}

// How big everything is, for the width available and the screen's height.
export function shelfSize({ room, viewHeight, count }) {
  const others = count - 1;
  if (room < UPRIGHT_BELOW) {
    const width = 2 * Math.floor((room - 16) / 2);
    const height = 2 * Math.round((width * 9) / 32);
    const depth = 46;
    const gap = 12;
    const length = height + others * (spaceFor(height, depth, TURN) + gap);
    return { upright: true, width, height, depth, gap, length, stage: Math.ceil(length) + 24, perspective: 1100 };
  }
  const depth = room < 1000 ? 44 : 56;
  const gap = 28;
  const turned = Math.cos(radians(TURN));
  const spare = room - others * (depth * Math.sin(radians(TURN)) + gap);
  const widest = Math.min(spare / (1 + others * turned), (viewHeight * 0.52 * 16) / 9);
  const width = 2 * Math.floor(widest / 2);
  const height = 2 * Math.round((width * 9) / 32);
  return { upright: false, width, height, depth, gap, length: room, stage: height + 2 * LIFT + 40, perspective: 1500 };
}

// Where every case is.
//   focus   which case is open; between two numbers while it changes
//   open    0 when all are shut, 1 when the chosen one is open
//   nudges  0 to 1 for each case, while the pointer is over it
//   swell   0 to 1, how strong the wave is, and phase, where it has got to
// `back` is how far the whole shelf steps away so it always fits its space.
export function shelfPose(size, { count, focus, open = 1, nudges = [], swell = 0, phase = 0 }) {
  const along = size.upright ? size.height : size.width;
  const at = -1 + (focus + 1) * open;
  const cases = Array.from({ length: count }, (_, i) => {
    const away = clamp(at - i, -1, 1);
    const angle = away * (TURN - NUDGE * (nudges[i] || 0) * Math.abs(away));
    const turn = Math.abs(Math.sin(radians(angle)));
    const wave = phase - i * STEP;
    return {
      angle,
      space: spaceFor(along, size.depth, angle),
      // The nearest edge of a case is always level with the open cover, so
      // turning sends a case into the page and never out past the screen.
      z: -((along / 2) * turn + (size.depth / 2) * Math.cos(radians(angle))),
      lift: size.upright ? 0 : LIFT * swell * Math.sin(wave),
      roll: ROLL * swell * Math.cos(wave) * (size.upright ? 0.4 : 1),
      shade: (Math.abs(angle) / TURN) * 0.35,
    };
  });
  const total = cases.reduce((sum, one) => sum + one.space, 0) + size.gap * (count - 1);
  let edge = -total / 2;
  for (const one of cases) {
    one.position = edge + one.space / 2;
    edge += one.space + size.gap;
  }
  // Two half-open cases need more room than one open one.
  const back = total > size.length + 1 ? size.perspective * (total / size.length - 1) : 0;
  return { cases, total, back };
}
