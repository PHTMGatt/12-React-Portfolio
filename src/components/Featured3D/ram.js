// Pure helpers for the RAM above The Daily Bytes row: no DOM and no three.js,
// so the node tests cover them directly. They turn "where is it on the screen"
// into a pose, and work out how large it can be drawn without being cut off.
//
// One unit is 100 mm. x runs along the stick, y is up, z is toward the reader,
// and the origin is the centre of the closed module.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
// Smootherstep: zero speed and zero acceleration at both ends.
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const part = (t, from, to) => ease(clamp01((t - from) / (to - from)));
const mix = (a, b, t) => a + (b - a) * t;

// The cover, as measured on the model: hollow, open along the bottom. Posts
// inside it stop anything going in further than `slot`.
export const COVER = { left: -0.679, right: 0.68, height: 0.194, depth: 0.104, slot: 0.04 };
// The memory stick is an illustration, at a DDR5 module's height. It is a
// little shorter than the real 133.35 mm, to clear the cover's ends.
export const STICK = { width: 1.32, height: 0.3125, thick: 0.0127 };
const INSERT = COVER.slot - 0.0015;
const TOTAL = COVER.height + STICK.height - INSERT;
export const COVER_Y = TOTAL / 2 - COVER.height;
export const STICK_TOP = COVER_Y + INSERT;
export const STICK_Y = STICK_TOP - STICK.height / 2;

// Eight memory chips on each side, four either side of the power chip.
export const CHIP = { width: 0.1, height: 0.094, depth: 0.011 };
export const CHIPS = [-0.575, -0.452, -0.329, -0.206, 0.206, 0.329, 0.452, 0.575];
export const CHIP_Y = STICK_TOP - 0.115;
const CHIP_OUT = 0.2;

// The five signs, left to right: where they are cut through the cover.
export const SIGNS = [-0.2, -0.1, 0, 0.102, 0.193];

// rowProgress() values: where it starts to close, where it is closed and lit.
export const CLOSE_FROM = 0.34;
export const CLOSE_TO = -0.15;
export const CAMERA_DISTANCE = 2.5;
// How far the module turns toward the cursor, in radians.
export const LOOK = { yaw: 0.1, pitch: 0.06 };

// Where the cover waits: above the stick, nearer the reader, and tipped so
// its hollow side shows. Then straight above the stick, before it lowers.
const AWAY = { y: 0.3, z: 0.3, yaw: 0.22, pitch: -0.62, roll: -0.1 };
const ABOVE = 0.13;
// The whole module starts back from the page and comes forward as it closes,
// so it grows into the space its parts needed while they were apart.
const BACK = { y: -0.16, z: -0.75 };
const FORWARD = 0.3;

// The pose for a given rowProgress(). `tilt` stands the whole module on a
// diagonal on narrow screens, where it would be tiny lying flat.
// Rotations are applied in the order pitch, yaw, roll.
export function ramPose(progress, tilt = 0) {
  const t = clamp01((CLOSE_FROM - progress) / (CLOSE_FROM - CLOSE_TO));
  const turn = part(t, 0, 0.86);
  const align = part(t, 0.1, 0.62);
  const lower = part(t, 0.6, 0.86);
  // Once it is closed it only turns slowly with the page.
  const drift = Math.max(0, Math.min(0.5, CLOSE_TO - progress)) * 0.7;
  return {
    t,
    module: {
      y: BACK.y * (1 - turn),
      z: mix(BACK.z, FORWARD, turn),
      yaw: mix(0.72, 0.24, turn) - drift,
      pitch: mix(0.3, 0.1, turn),
      roll: tilt + mix(0.14, 0, turn),
    },
    cover: {
      y: mix(AWAY.y, ABOVE, align) - ABOVE * lower,
      z: AWAY.z * (1 - align),
      yaw: AWAY.yaw * (1 - align),
      pitch: AWAY.pitch * (1 - align),
      roll: AWAY.roll * (1 - align),
    },
    // How far each chip is off the board: they land one after another.
    chips: CHIPS.map((_, i) => CHIP_OUT * (1 - part(t, 0.04 + i * 0.03, 0.34 + i * 0.03))),
    // How brightly each sign is lit.
    signs: SIGNS.map((_, i) => part(t, 0.84 + i * 0.022, 0.91 + i * 0.022)),
  };
}

export function rotate([x, y, z], { pitch = 0, yaw = 0, roll = 0 }) {
  const y1 = y * Math.cos(pitch) - z * Math.sin(pitch);
  const z1 = y * Math.sin(pitch) + z * Math.cos(pitch);
  const x2 = x * Math.cos(yaw) + z1 * Math.sin(yaw);
  const z2 = z1 * Math.cos(yaw) - x * Math.sin(yaw);
  return [x2 * Math.cos(roll) - y1 * Math.sin(roll), x2 * Math.sin(roll) + y1 * Math.cos(roll), z2];
}

const corners = (left, right, bottom, top, back, front) =>
  [left, right].flatMap((x) => [bottom, top].flatMap((y) => [back, front].map((z) => [x, y, z])));

// The cover turns about the middle of its open edge.
export function coverCorners({ cover }) {
  return corners(COVER.left, COVER.right, 0, COVER.height, -COVER.depth, COVER.depth).map((corner) => {
    const [x, y, z] = rotate(corner, cover);
    return [x, y + COVER_Y + cover.y, z + cover.z];
  });
}

// The largest reach of every part over the whole move, in pixels for a camera
// with a focal length of one pixel. Multiply by the focal length to get pixels.
export function ramReach(tilt = 0) {
  const all = { left: 0, right: 0, top: 0, bottom: 0 };
  const out = STICK.thick / 2 + CHIP.depth + CHIP_OUT;
  for (let progress = CLOSE_FROM; progress >= CLOSE_TO - 0.5; progress -= 0.02) {
    const pose = ramPose(progress, tilt);
    const chips = Math.max(...pose.chips) ? out : STICK.thick / 2 + CHIP.depth;
    const points = [
      ...coverCorners(pose),
      ...corners(-STICK.width / 2, STICK.width / 2, STICK_TOP - STICK.height, STICK_TOP, -STICK.thick, STICK.thick),
      ...corners(CHIPS[0] - CHIP.width / 2, CHIPS[7] + CHIP.width / 2, CHIP_Y - CHIP.height / 2, CHIP_Y + CHIP.height / 2, -chips, chips),
    ];
    for (const look of [-1, 1]) {
      for (const nod of [-1, 1]) {
        const turn = { ...pose.module, yaw: pose.module.yaw + look * LOOK.yaw, pitch: pose.module.pitch + nod * LOOK.pitch };
        for (const point of points) {
          const [x, up, near] = rotate(point, turn);
          const y = up + turn.y;
          const scale = 1 / (CAMERA_DISTANCE - near - turn.z);
          all.left = Math.min(all.left, x * scale);
          all.right = Math.max(all.right, x * scale);
          all.top = Math.max(all.top, y * scale);
          all.bottom = Math.min(all.bottom, y * scale);
        }
      }
    }
  }
  return all;
}

// How to draw it in a canvas of this size: the camera's focal length in
// pixels, and where the module's centre goes, so nothing is ever cut off.
// Narrow canvases get the diagonal that lets it be largest.
export function ramLayout(width, height, edge = 10) {
  const room = { width: Math.max(1, width - edge * 2), height: Math.max(1, height - edge * 2) };
  const fit = (tilt) => {
    const reach = ramReach(tilt);
    const focal = Math.min(room.width / (reach.right - reach.left), room.height / (reach.top - reach.bottom));
    return {
      tilt,
      focal,
      x: width / 2 - ((reach.left + reach.right) / 2) * focal,
      y: height / 2 + ((reach.top + reach.bottom) / 2) * focal,
    };
  };
  if (width > height) return fit(0);
  return [0.5, 0.65, 0.8, 0.95].map(fit).reduce((best, one) => (one.focal > best.focal ? one : best));
}
