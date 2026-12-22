// The "slash" prototype (KatanaBackdrop with ?slash in the address). The
// katana travels DOWN the page with the scroll, point first, and as it passes
// each featured row's image it cuts through it on a steep diagonal, top to
// bottom; the halves tear apart sideways, then heal, and the image is whole
// and still. The cuts zig-zag: one leans one way, the next the other.
//
// Everything here is a pure function of where the image is on the screen:
// no smoothing, no lag, so nothing moves unless the reader scrolls, and a
// fast fling or a jump lands exactly where a slow scroll would.

import { HALF_HEIGHT, LENGTH } from './backdrop.js';

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

// The cut runs from TOP (a share of the image's width) at its top edge to
// BOTTOM at its bottom edge; dir -1 mirrors it.
// 0.78 to 0.22 is 45 degrees on the rows' 16:9 images. dir 1 runs top right
// to bottom left, -1 top left to bottom right: the cuts zig-zag down the page.
export const CUT = { top: 0.78, bottom: 0.22 };
export const cutLine = (dir = 1) =>
  dir > 0 ? { top: CUT.top, bottom: CUT.bottom } : { top: 1 - CUT.top, bottom: 1 - CUT.bottom };

// Where one image's slash is.
//   m  the image's centre below the screen's centre, in screen heights
// Returns
//   weight  0..1, how much the katana is busy with this image (it comes to
//           the front and full strength for it)
//   sweep   0..1, the blade's point from the image's top edge to its bottom
//   split   0..1..0, how far the halves are torn apart
//   line    0..1, how bright the cut is
export function slashState(m) {
  const sweep = ease(clamp01((0.34 - m) / 0.42));
  const after = clamp01((-0.04 - m) / 0.22);
  const weight = Math.min(ease(clamp01((0.46 - m) / 0.12)), ease(clamp01((m + 0.18) / 0.12)));
  return {
    weight,
    sweep,
    split: after >= 1 ? 0 : Math.sin(Math.PI * after),
    line: sweep > 0 && after < 1 ? 1 - after : 0,
  };
}

// A point on the screen (CSS px, from the canvas's top left) at the depth of
// the katana, in scene units (backdrop.js).
export function toWorld(px, py, width, height) {
  const unit = HALF_HEIGHT / (height / 2);
  return { x: (px - width / 2) * unit, y: -(py - height / 2) * unit };
}

// The katana's pose for one image's cut: point down along the cut, the point
// at `sweep` of the way down it, the hilt trailing above.
//   media  the image's box on the canvas, CSS px { left, top, right, bottom }
//   dir    1 or -1, which way the cut leans
export function slashPose(state, media, width, height, dir = 1) {
  const unit = HALF_HEIGHT / (height / 2);
  const half = LENGTH / 2 / unit;
  const line = cutLine(dir);
  const w = media.right - media.left;
  const h = media.bottom - media.top;
  const x0 = media.left + w * line.top;
  const x1 = media.left + w * line.bottom;
  // Along the cut, a little past both edges.
  const length = Math.hypot(x1 - x0, h);
  const ux = (x1 - x0) / length;
  const uy = h / length;
  const travel = lerp(-30, length + 30, state.sweep);
  const tipX = x0 + ux * travel;
  const tipY = media.top + uy * travel;
  const centre = toWorld(tipX - ux * half, tipY - uy * half, width, height);
  return {
    x: centre.x,
    y: centre.y,
    z: 0.3,
    // The hilt points back up the cut (y is up in the scene).
    tilt: Math.atan2(uy, -ux),
    yaw: -0.2,
    roll: state.sweep * Math.PI * 2,
  };
}

// Between two poses.
export function blendPose(from, to, t) {
  return {
    x: lerp(from.x, to.x, t),
    y: lerp(from.y, to.y, t),
    z: lerp(from.z, to.z, t),
    tilt: lerp(from.tilt, to.tilt, t),
    yaw: lerp(from.yaw, to.yaw, t),
    roll: lerp(from.roll, to.roll, t),
    opacity: lerp(from.opacity, 1, t),
  };
}
