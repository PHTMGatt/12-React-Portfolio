// Pure helpers for the falling words and letters (falling.js): no DOM, so the
// node tests cover them directly. Lengths are in pixels, angles in degrees and
// times in milliseconds.

// A block of text falls in once its top is above FALL_AT of the screen's
// height, and lifts out again once it is back below LIFT_AT. The gap between
// the two stops it flickering around one line.
export const FALL_AT = 0.84;
export const LIFT_AT = 0.93;

// What each kind of piece does at most. Big titles drift down the furthest
// and turn a little; small text only tips, so it stays easy to read. The
// amounts are kept small on purpose: the text should settle, not slam.
export const KINDS = {
  letter: { drop: 90, side: 16, near: 90, flip: 34, spin: 22, step: 26, loose: 160, spread: 480, time: 860 },
  word: { drop: 46, side: 8, near: 30, flip: 22, spin: 6, step: 22, loose: 70, spread: 400, time: 760 },
  whole: { drop: 30, side: 0, near: 0, flip: 14, spin: 1.5, step: 70, loose: 0, spread: 420, time: 700 },
};

// 0 to 1, always the same for the same piece, so a fall played backwards
// retraces itself.
const mix = (i, salt) => {
  const value = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
const either = (i, salt) => mix(i, salt) * 2 - 1;

// Where a piece falls from. `room` is the clear space above it: a piece never
// starts higher than that, so it cannot pass in front of what is up there.
export function pieceStart(kind, { i, count, room }) {
  const k = KINDS[kind];
  const step = Math.min(k.step, k.spread / Math.max(1, count - 1));
  return {
    x: either(i, 1) * k.side,
    y: -Math.min(k.drop * (0.75 + 0.5 * mix(i, 2)), Math.max(0, room)),
    z: mix(i, 3) * k.near,
    flip: -k.flip * (0.5 + 0.5 * mix(i, 4)),
    spin: either(i, 5) * k.spin,
    delay: i * step + mix(i, 6) * k.loose,
    time: k.time,
  };
}

// The order pieces land in: the bottom line first, each line left to right. So
// a piece never falls through a line that has already landed.
export function landingOrder(a, b) {
  return Math.round(b.rect.top) - Math.round(a.rect.top) || a.rect.left - b.rect.left;
}

// What a block should do now: 'fall', 'lift', 'set' (be in place with no
// movement, because it is already above the screen) or null for nothing.
export function nextMove({ placed, top, bottom, viewHeight }) {
  if (placed) return top > viewHeight * LIFT_AT ? 'lift' : null;
  if (bottom < 0) return 'set';
  return top < viewHeight * FALL_AT ? 'fall' : null;
}
