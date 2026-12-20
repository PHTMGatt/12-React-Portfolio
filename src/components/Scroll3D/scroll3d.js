// Pure helpers for the scroll-driven 3D section. No DOM or three.js here, so
// the node tests can cover them directly.

// Decide whether this visitor gets the live WebGL scene or the static image.
// Anything that suggests the scene would be unwelcome or slow wins: a reduced
// motion preference, no WebGL, a data saver, a very slow connection, or a
// low-power device (under 4 cores or under 4 GB of memory, as reported).
export function chooseMode({
  reducedMotion = false,
  webgl = false,
  saveData = false,
  effectiveType = '',
  hardwareConcurrency,
  deviceMemory,
} = {}) {
  if (reducedMotion) return { mode: 'static', reason: 'reduced-motion' };
  if (!webgl) return { mode: 'static', reason: 'no-webgl' };
  if (saveData) return { mode: 'static', reason: 'save-data' };
  if (effectiveType === 'slow-2g' || effectiveType === '2g') return { mode: 'static', reason: 'slow-network' };
  if (typeof hardwareConcurrency === 'number' && hardwareConcurrency < 4) return { mode: 'static', reason: 'low-power' };
  if (typeof deviceMemory === 'number' && deviceMemory < 4) return { mode: 'static', reason: 'low-power' };
  return { mode: 'live', reason: 'capable' };
}

const clamp01 = (value) => Math.min(1, Math.max(0, value));

// How far the reader is through the pinned part of the section: 0 when its top
// reaches the top of the sticky area, 1 when its bottom reaches the bottom.
export function sectionProgress(top, height, viewport, offset = 0) {
  const travel = height - (viewport - offset);
  if (travel <= 0) return 0;
  return clamp01((offset - top) / travel);
}

// Which of the copy beats is current for a given progress.
export function activeBeat(progress, beats = 3) {
  return Math.min(beats - 1, Math.floor(clamp01(progress) * beats));
}

const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (from, to, value) => smooth(clamp01((value - from) / (to - from)));

// One shot per text beat. The katana lies along its own X axis, tip at -1 and
// pommel at +1, with the guard at GUARD.
//   roll  turn about the katana's own length
//   yaw   swing toward or away from the camera (negative: handle nearer)
//   tilt  angle on screen (0: level, handle to the right)
//   zoom  1 fills the stage with the whole katana, more is a close-up
//   focus the point along the length that sits at the centre of the stage
export const GUARD = 0.4;
export const SHOTS = [
  // 01 Made with Meshy AI: the whole piece, presented.
  { roll: -2.6, yaw: -0.35, tilt: 0.5, zoom: 0.92, focus: 0, light: 0.2 },
  // 02 Cut down for the web: close on the guard and wrap, wireframe showing.
  { roll: 0.6, yaw: -0.58, tilt: -0.42, zoom: 3.3, focus: GUARD - 0.1, light: 1.5 },
  // 03 Drawn live as you scroll: drawn and raised, filling the stage.
  { roll: 3.3, yaw: -0.88, tilt: -2.12, zoom: 1.04, focus: 0, light: 3.3 },
];

// Each shot holds while its beat is being read. The next beat's text takes
// over (at 1/3 and 2/3) late in the move toward its shot, which settles soon
// after.
const MOVES = [
  [0.12, 0.38],
  [0.5, 0.76],
];
// A little turn that never stops, so the model always answers the scroll.
const DRIFT = 0.5;

// `aspect` is the stage's width over its height. The two full-length shots
// lean toward the stage's diagonal, so a tall phone stage is filled as well as
// a square one.
export function poseAt(progress, aspect = 1) {
  const p = clamp01(progress);
  const toSecond = ramp(MOVES[0][0], MOVES[0][1], p);
  const toThird = ramp(MOVES[1][0], MOVES[1][1], p);
  const [a, b, c] = SHOTS;
  const pose = {};
  for (const key of Object.keys(a)) pose[key] = mix(mix(a[key], b[key], toSecond), c[key], toThird);
  const lean = Math.atan(1 / Math.max(0.4, aspect)) - Math.PI / 4;
  pose.tilt += lean * (1 - toSecond + toThird);
  pose.roll += DRIFT * (p - 0.5);
  // The triangle mesh shows only around the second beat.
  pose.wire = ramp(0.26, 0.38, p) * (1 - ramp(0.5, 0.62, p));
  return pose;
}

// The camera sits `distance` half-lengths back with a vertical field of view of
// `fov` degrees. Returns the largest scale at which both ends of the katana
// stay inside `margin` of the stage for this pose, whatever the stage's shape.
// poseAt().zoom multiplies it.
export const CAMERA = { fov: 30, distance: 5.2 };
export function fitScale(pose, aspect, { fov = CAMERA.fov, distance = CAMERA.distance, margin = 0.88 } = {}) {
  const reachY = margin * Math.tan((fov * Math.PI) / 360);
  const reachX = reachY * aspect;
  let scale = Infinity;
  for (const end of [-1, 1]) {
    const along = end - pose.focus;
    const x = along * Math.cos(pose.yaw) * Math.cos(pose.tilt);
    const y = along * Math.cos(pose.yaw) * Math.sin(pose.tilt);
    const z = -along * Math.sin(pose.yaw);
    for (const [offset, reach] of [
      [Math.abs(x), reachX],
      [Math.abs(y), reachY],
    ]) {
      const denominator = offset + reach * z;
      if (denominator > 1e-6) scale = Math.min(scale, (reach * distance) / denominator);
    }
  }
  return scale;
}
