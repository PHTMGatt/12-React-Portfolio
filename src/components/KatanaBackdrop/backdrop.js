// Pure helpers for the katana behind the featured rows (KatanaBackdrop.jsx):
// no DOM and no three.js, so the node tests cover them directly.
//
// Units: the camera sees a band 2 * HALF_HEIGHT tall; x is to the right, y up.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
// Smootherstep: no jolt at either end.
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export const CAMERA = { fov: 30, distance: 5 };
export const HALF_HEIGHT = CAMERA.distance * Math.tan(((CAMERA.fov / 2) * Math.PI) / 180);
// The katana's length: a little over half the screen's height.
export const LENGTH = 1.5;
// How strong it is at most: faint, so it never competes with the rows.
export const STRENGTH = 0.2;

// How far through its fall the katana is: 0 when the first featured row's
// centre is at the screen's centre, 1 when the showcase row is where its own
// katana takes over (armour.js KATANA_FROM). Rects are page positions in px.
//   first  { top, bottom } of the first featured row
//   last   { top, bottom } of the showcase row
//   handOff  the showcase row's rowProgress() at the hand-off
export function fallProgress({ first, last, scrollY, viewHeight, handOff }) {
  const from = (first.top + first.bottom) / 2 - viewHeight / 2;
  const to = (last.top + last.bottom) / 2 - viewHeight / 2 - handOff * viewHeight;
  if (to <= from) return 1;
  return (scrollY - from) / (to - from);
}

// Its pose for a fallProgress(). It drifts down the right of the screen, where
// the rows' gaps and the showcase's armour are, turning slowly so the blade
// shows its flat and its edge in turn, and comes upright, point down, as it
// nears the showcase row. It fades in at the start and out at the hand-off.
//   aspect  the screen's width over its height
export function backdropPose(progress, aspect = 16 / 9) {
  const p = clamp01(progress);
  const halfWidth = HALF_HEIGHT * aspect;
  // On narrow screens it keeps to the middle, where it fits.
  const lane = aspect < 0.9 ? 0.18 : 0.5;
  const fade = Math.min(clamp01(progress / 0.08), clamp01((1 - progress) / 0.07));
  return {
    opacity: STRENGTH * ease(fade),
    // It ends to the right of the armour, where the showcase's katana lands.
    x: halfWidth * (lane + (aspect < 0.9 ? 0.1 : 0.25) * p - 0.2 * Math.sin(p * Math.PI)),
    y: HALF_HEIGHT * (0.75 - 1.1 * ease(p)),
    z: -0.6 + 0.6 * p,
    // Level at first, point down by the end.
    tilt: (Math.PI / 2) * ease(clamp01(p / 0.9)) + 0.25 * (1 - p),
    // The turn is around the blade itself. Turning it around the upright axis
    // would point it at the reader, and only the pommel would show.
    yaw: -0.35,
    roll: Math.PI * 2.5 * (1 - p),
  };
}
