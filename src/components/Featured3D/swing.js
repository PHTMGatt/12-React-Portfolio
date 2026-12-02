// Pure helpers for the swinging cases: no DOM, so the node tests cover them
// directly. Lengths are in pixels and angles in degrees.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (from, to, t) => from + (to - from) * t;
const radians = (degrees) => (degrees * Math.PI) / 180;

export const PERSPECTIVE = 1500;
// The furthest any part of a case comes out of the page.
export const POP = 60;
// How far a case is turned: edge-on at first, a little turned at rest so it
// still looks solid, less turned as it leaves, and almost flat when the
// pointer is over it.
export const SHUT = 87;
export const REST = 20;
export const LEAVE = 7;
export const FACING = 3;

// rowProgress() values: where a case starts to open, where it is open, and
// where it has finished turning on its way out.
export const OPEN_FROM = 0.5;
export const OPEN_TO = 0.06;
export const LEAVE_TO = -0.6;

// Beside its text, a case can reach this far past its column on each side.
// The space before the text is always at least twice this.
export const bleed = (room) => (room < 440 ? 0 : 16);

// How big a case is. Even at its nearest it fits the width it is given, both
// when it is flat and when its outer edge is turned to the reader.
export function swingSize(room) {
  const depth = room < 500 ? 40 : 54;
  const half = ((room + 2 * bleed(room)) * (1 - POP / PERSPECTIVE) - 4) / 2;
  const width = 2 * Math.floor(Math.min(half - 4, (half - depth / 2) / Math.cos(radians(REST))));
  const height = 2 * Math.round((width * 9) / 32);
  return { width, height, depth, stage: Math.ceil(height * 1.05) + 52 };
}

// Where a case is. `side` is 1 when the text is to the right, or below, and
// -1 when it is to the left. The case turns about its outer edge, the one away
// from the text, like a door. `face` is 0 to 1, while the pointer is over it.
export function swingPose(size, { progress, side = 1, face = 0 }) {
  const opened = smooth(clamp01((OPEN_FROM - progress) / (OPEN_FROM - OPEN_TO)));
  const leaving = smooth(clamp01(progress / LEAVE_TO));
  const turned = mix(mix(SHUT, REST, opened), LEAVE, leaving);
  const angle = mix(turned, Math.min(turned, FACING), face * opened);
  const half = size.width / 2;
  const cos = Math.cos(radians(angle));
  const sin = Math.sin(radians(angle));
  return {
    angle: side * angle,
    x: -side * half * Math.max(0, Math.cos(radians(REST)) - cos),
    // The nearest edge is always POP out of the page; the rest is behind it.
    z: POP - (half * sin + (size.depth / 2) * cos),
    shade: (angle / SHUT) * 0.3,
    // How strongly its name shows on the edge: gone before the edge is too
    // thin to read.
    name: smooth(clamp01((sin - 0.5) / 0.35)),
    // How wide the case looks, for its shadow.
    across: (size.width * cos + size.depth * sin) / size.width,
  };
}
