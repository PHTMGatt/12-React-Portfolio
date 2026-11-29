// Pure helpers for the 3D featured-work rows: no DOM and no three.js, so the
// node tests cover them directly. The page keeps its normal rows and normal
// scrolling; these turn "where is this row on the screen" into a pose for its
// image, and, for the last row, a pose for the katana.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
// Smootherstep: zero speed and zero acceleration at both ends, so nothing
// starts or stops with a jolt.
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Where a row's image is on the screen: 0 when its centre is at the centre of
// the screen, positive while it is still below, negative once it has passed
// above. One screen height is 1.
export function rowProgress(centreY, viewTop, viewHeight) {
  if (viewHeight <= 0) return 0;
  return (centreY - (viewTop + viewHeight / 2)) / viewHeight;
}

// Each row's image moves in its own way, so the rows don't read as one effect
// repeated. yaw: which side it swings in from (positive: its right edge leads
// toward the reader). pitch: how much it tips up like a lid. roll: a small
// turn on the screen. lift: how far it comes off the page, as a share of its
// width.
export const VARIANTS = [
  { yaw: 1, pitch: 0.22, roll: -0.05, lift: 0.2 },
  { yaw: -1, pitch: 0.3, roll: 0.05, lift: 0.24 },
  { yaw: 0.3, pitch: 1, roll: 0.07, lift: 0.2 },
  { yaw: -0.55, pitch: 0.3, roll: 0.02, lift: 0.12 },
];

// How far from the centre of the screen an image stays flat and readable, and
// where its move is complete, in screen heights.
export const FLAT_ZONE = 0.09;
export const FULL_SWING = 0.6;

// The pose of a row's image for a given rowProgress().
//   amount  1 on large screens, less on phones, where the motion is smaller
// Angles are radians; lift is a share of the image's width, toward the reader.
export function cardPose(progress, variant = VARIANTS[0], amount = 1) {
  const coming = progress > 0;
  const swing = ease(clamp01((Math.abs(progress) - FLAT_ZONE) / (FULL_SWING - FLAT_ZONE)));
  // Arriving, it swings in wide; leaving, it tilts away more gently.
  const side = coming ? 1 : -0.6;
  // It comes furthest off the page part of the way in, then settles.
  const bump = Math.sin(Math.PI * clamp01((Math.abs(progress) - FLAT_ZONE) / 0.42));
  return {
    yaw: variant.yaw * 0.92 * side * swing * amount,
    pitch: variant.pitch * 0.62 * side * swing * amount,
    roll: variant.roll * (coming ? 1 : -1) * swing * amount,
    lift: (0.035 + variant.lift * bump * (coming ? 1 : 0.4)) * amount,
    // 1 while flat at the centre: the image is at full brightness.
    rest: 1 - swing,
  };
}

// The katana on the last row, for that row's rowProgress(). It builds behind
// the card as the row comes up the screen, then comes out through it, toward
// the reader and past its edges, turning all the way. Lengths are shares of
// the card's width; x and y are offsets from the card's centre.
//   layout  'wide' (image beside the text) or 'stacked' (phones)
export const KATANA = {
  wide: { x: 0.24, y: -0.02, length: 0.8, lean: -0.24, tilt: 1.0, from: -0.14, to: 0.82 },
  stacked: { x: 0.12, y: 0.06, length: 0.62, lean: -0.3, tilt: 1.12, from: -0.12, to: 0.6 },
};
export const BUILD_FROM = 0.52;
export const BUILD_TO = 0.14;
export const OUT_TO = -0.4;

export function katanaPose(progress, layout = 'wide') {
  const staging = KATANA[layout] || KATANA.wide;
  const build = ease(clamp01((BUILD_FROM - progress) / (BUILD_FROM - BUILD_TO)));
  const out = clamp01((BUILD_TO - progress) / (BUILD_TO - OUT_TO));
  return {
    build,
    out,
    x: staging.x * build,
    y: mix(-0.12, staging.y, build),
    // Behind the card, then through it.
    z: mix(-0.3, mix(staging.from, staging.to, ease(out)), build),
    halfLength: mix(0.3, staging.length, build),
    // Standing behind the card at first; tipped toward the reader by the end.
    tilt: mix(0.15, staging.tilt - 0.14 * out, build),
    lean: staging.lean * build,
    spin: 2.4 * build + 2 * Math.PI * out,
    // The forge light comes up with the katana and dies as the row leaves.
    forge: build * (1 - ease(clamp01((OUT_TO - 0.05 - progress) / 0.25))),
  };
}
