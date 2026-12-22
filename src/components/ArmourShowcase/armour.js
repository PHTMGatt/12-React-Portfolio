// Pure helpers for the armour display on the home page's last featured row: no DOM and no
// three.js, so the node tests cover them directly. The page keeps its normal
// rows and normal scrolling; these turn "where is the row on the screen" into
// a place for the canvas and a pose for the helmet and the chest piece.
//
// Lengths are shares of the display's full height (helmet top to the bottom of
// the chest piece) unless a name says pixels. x is to the right, y is up, z is
// toward the reader, and the origin is the centre of the finished display.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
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

// The two pieces come from separate files with unrelated sizes, so each is
// fitted to a box here. width and depth are what the fitted model measures;
// they are used for the clearance checks. The helmet is a little larger than
// life against the chest piece, as it is on a real armour stand.
export const PIECES = {
  helmet: { height: 0.44, width: 0.445, depth: 0.405 },
  cuirass: { height: 0.62, width: 0.708, depth: 0.396 },
};
// Seated, the helmet's knot hangs this far below the top of the collar, inside
// its opening, and the helmet stands NECK_FORWARD in front of the chest
// piece's centre: the mask's neck band is then just above the collar's rim,
// as on an armour stand. Measured on the models, the nearest surfaces are
// still about 0.018 apart there (the helmet's flap meets the shoulder knot at
// about 0.075). Until the last moment the helmet is held NECK_LIFT higher,
// with clear air between the two. The two heights less the seat add up to 1.
export const NECK_SEAT = 0.06;
export const NECK_FORWARD = 0.085;
export const NECK_LIFT = 0.11;
// The camera's distance from the display. Close enough that a piece coming
// forward visibly grows.
export const CAMERA_DISTANCE = 2.3;

// The finished display: the chest piece low, the helmet above it, both turned
// a little toward the text.
const REST = {
  cuirass: { x: 0, y: -0.5 + PIECES.cuirass.height / 2, z: 0 },
  helmet: { x: 0, y: 0.5 - PIECES.helmet.height / 2, z: 0 },
};
// Where each piece waits before the row arrives, as an offset from its place
// in the finished display: apart, well back, and turned away. Neither offset
// brings the pieces closer together in height, so they can never touch.
const APART = {
  cuirass: { x: -0.1, y: -0.02, z: -1.25, yaw: 2.2 },
  // The helmet makes exactly one full turn on its way in (Bryen, 2026-12-21).
  helmet: { x: 0.13, y: 0.27, z: -1.7, yaw: -Math.PI * 2 },
};

// rowProgress() values: where the pieces start to move, where the display is
// complete, and how far past the centre it stays in its best pose.
export const ASSEMBLE_FROM = 0.9;
export const ASSEMBLE_TO = 0.16;
export const HOLD_TO = -0.3;
// The finished display faces a little toward the text, and keeps turning very
// slowly with the scroll so it reads as an object, not a picture.
export const REST_YAW = 0.3;
export const DRIFT = 0.22;
// In the finished pose the whole display stands this far off the page.
export const FORWARD = 0.2;

// The pose of both pieces for a given rowProgress().
//   side  1 when the text is to the left of the display, -1 when it is to the
//         right, 0 on phones, where the display stands above the text
//   ending  where the katana ends up: 'side' planted beside the chest piece,
//           or 'back' sheathed across the back (the ?slash prototype)
export function armourPose(progress, side = 1, ending = 'side') {
  const travel = clamp01((ASSEMBLE_FROM - progress) / (ASSEMBLE_FROM - ASSEMBLE_TO));
  // The chest piece arrives first; the helmet turns last and settles onto it.
  // Only once both are in line does the helmet come down onto the collar.
  const body = ease(clamp01(travel / 0.74));
  const head = ease(clamp01((travel - 0.1) / 0.74));
  const seat = ease(clamp01((travel - 0.84) / 0.16));
  const turn = side || 1;
  // After it is complete it only turns a few degrees as the page moves on.
  const drift = DRIFT * Math.max(-0.6, Math.min(ASSEMBLE_TO, progress));
  const yaw = -turn * REST_YAW * (side ? 1 : 0.4) + drift;
  const place = (name, amount, forward = 0) => {
    const rest = REST[name];
    const away = APART[name];
    const gone = 1 - amount;
    return {
      // `forward` is toward the display's own front, which is turned by yaw.
      x: rest.x + Math.sin(yaw) * forward + away.x * turn * gone,
      y: rest.y + away.y * gone,
      z: rest.z + Math.cos(yaw) * forward + FORWARD * amount + away.z * gone,
      yaw: yaw * amount + (away.yaw * turn + yaw) * gone,
    };
  };
  const helmet = place('helmet', head, NECK_FORWARD);
  helmet.y += NECK_LIFT * (1 - seat);
  // The helmet's one turn has weight: it starts slowly, and it is finished
  // (and still) a moment before the helmet lowers onto the collar, so it
  // lands softly instead of screwing itself down.
  const spin = ease(clamp01((travel - 0.1) / 0.68));
  helmet.yaw = yaw + APART.helmet.yaw * turn * (1 - spin);
  return {
    // 0 apart, 1 complete.
    assembled: Math.min(body, head) * (0.6 + 0.4 * seat),
    // 0 until the pieces are in line, 1 once the helmet is seated.
    seat,
    cuirass: place('cuirass', body),
    helmet,
    katana: ending === 'back' ? sheathPose(progress, side) : katanaPose(progress, side),
  };
}

// The katana: the last beat of the same row. Once the helmet is seated it
// comes in from high and far behind the display, point first, turning on its
// own length so the light runs along the blade, and drives into the ground
// beside the chest piece with a short shiver. It never crosses the armour.
// Its length is the display's full height: the hilt ends level with the
// helmet's crest. Along its own x axis, tip at -x (see Scroll3D/scroll3d.js).
export const KATANA = { length: 1, thickness: 0.1 };
// rowProgress() values: when it sets off, and when it has stopped shivering.
// It lands a little past the middle of the screen, while the row is in view.
export const KATANA_FROM = 0.17;
export const KATANA_TO = -0.2;
const KATANA_IMPACT = 0.72;
const KATANA_REST_Y = -0.09;
const KATANA_FLAT = 0;
// Where it flies in from, as an offset from where it lands.
const KATANA_AWAY = { x: 0.08, y: 0.5, z: -1.3, roll: Math.PI * 3 };

export function katanaPose(progress, side = 1) {
  const turn = side || 1;
  const u = clamp01((KATANA_FROM - progress) / (KATANA_FROM - KATANA_TO));
  // Flight: it picks up speed all the way in (a thrown blade does not ease
  // into the ground), then stops dead. The page's scroll smoothing rounds off
  // the stop just enough.
  const flight = clamp01(u / KATANA_IMPACT);
  const g = flight * flight;
  const gone = 1 - g;
  // The shiver after impact: a few quick, fading sways about the point.
  const after = clamp01((u - KATANA_IMPACT) / (1 - KATANA_IMPACT));
  const shiver = after > 0 ? 0.06 * Math.exp(-4.5 * after) * Math.sin(after * Math.PI * 4) : 0;
  return {
    // 0 while it is not on the page; it appears far back, before it is large.
    show: clamp01(flight / 0.28),
    // 1 from the moment it strikes the ground.
    landed: after > 0 || u >= 1 ? 1 : 0,
    x: (side ? 0.43 : 0.395) * turn + KATANA_AWAY.x * turn * gone,
    // Its point a little into the ground the chest piece stands on.
    y: KATANA_REST_Y + KATANA_AWAY.y * gone,
    z: FORWARD + KATANA_AWAY.z * gone,
    // Point down, leaning a touch toward the armour.
    tilt: Math.PI / 2 + turn * (0.07 + shiver),
    // Turned a little to the reader, so the blade shows its flat.
    yaw: -0.35 * turn,
    // Lands with the flat of the blade to the reader.
    roll: KATANA_FLAT - KATANA_AWAY.roll * gone,
  };
}

// The ?slash prototype's ending: the katana is worn on the samurai's back, in
// a sheath slung across it, the hilt up over one shoulder. It comes in high
// behind, point first and turning on its length, lines up with the sheath's
// mouth, and slides home along its own length, slowing to a soft stop.
// Placed relative to the chest piece (frame: true): x, y, z and the turns are
// in the chest piece's own space, and move and turn with it.
export const SHEATH = { x: 0.05, y: 0.2, z: -0.25, lean: 0.5, length: 0.74, offset: -0.13 };

export function sheathPose(progress, side = 1) {
  const turn = side || 1;
  const u = clamp01((KATANA_FROM - progress) / (KATANA_FROM - KATANA_TO));
  // Hilt up and out over the shoulder on the side away from the text.
  // On phones it stands a little straighter, to keep the display wide.
  const tilt = Math.PI / 2 - turn * (side ? SHEATH.lean : SHEATH.lean * 0.7);
  const ax = Math.cos(tilt);
  const ay = Math.sin(tilt);
  const fly = ease(clamp01(u / 0.55));
  // How much of the blade is still out of the sheath, along its length.
  const out = (side ? 0.16 : 0.12) * (1 - ease(clamp01((u - 0.55) / 0.4)));
  const gone = 1 - fly;
  return {
    show: clamp01(u / 0.16),
    landed: u >= 0.95 ? 1 : 0,
    frame: true,
    x: SHEATH.x * turn + ax * out,
    y: SHEATH.y + ay * out + 0.2 * gone,
    z: SHEATH.z - 1.5 * gone,
    tilt,
    yaw: 0,
    // Turning on its length on the way in, still before it slides home.
    roll: -Math.PI * 3 * gone,
  };
}

// A box sure to contain the katana on the screen, like pieceBounds().
//   frame  for a katana placed relative to the chest piece: the chest piece's
//          pose { x, y, z, yaw }
export function katanaBounds(placed, distance = CAMERA_DISTANCE, frame = null) {
  const half = KATANA.length / 2;
  // Its own x axis after the turns (three.js order ZYX: roll, then yaw, then tilt).
  const dx = Math.cos(placed.tilt) * Math.cos(placed.yaw);
  const dy = Math.sin(placed.tilt) * Math.cos(placed.yaw);
  const dz = -Math.sin(placed.yaw);
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const end of [-1, 1]) {
    let x = placed.x + dx * half * end;
    let y = placed.y + dy * half * end;
    let z = placed.z + dz * half * end;
    if (frame) {
      const cos = Math.cos(frame.yaw);
      const sin = Math.sin(frame.yaw);
      [x, z] = [frame.x + x * cos + z * sin, frame.z - x * sin + z * cos];
      y += frame.y;
    }
    z += KATANA.thickness / 2;
    const scale = distance / (distance - Math.min(z, distance * 0.9));
    const pad = (KATANA.thickness / 2) * scale;
    box.left = Math.min(box.left, x * scale - pad);
    box.right = Math.max(box.right, x * scale + pad);
    box.top = Math.min(box.top, -y * scale - pad);
    box.bottom = Math.max(box.bottom, -y * scale + pad);
  }
  return box;
}

// The space between the bottom of the helmet and the top of the chest piece.
// The pieces only turn about the upright axis, so while this is positive they
// cannot cut into each other. It goes negative, down to -NECK_SEAT, only
// while the helmet is seating: straight down, with the two already in line.
export function neckClearance(pose) {
  return pose.helmet.y - PIECES.helmet.height / 2 - (pose.cuirass.y + PIECES.cuirass.height / 2);
}

// A box that is sure to contain a piece on the screen: { left, right, top, bottom } from the display's centre, y down, in
// shares of the display's height.
export function pieceBounds(name, placed, distance = CAMERA_DISTANCE) {
  const piece = PIECES[name];
  // The piece's own box, turned by its yaw: how far it reaches sideways and
  // toward the camera. Its nearest face is the largest on the screen.
  const cos = Math.abs(Math.cos(placed.yaw || 0));
  const sin = Math.abs(Math.sin(placed.yaw || 0));
  const reach = (cos * piece.width + sin * piece.depth) / 2;
  const near = (sin * piece.width + cos * piece.depth) / 2;
  const scale = distance / (distance - Math.min(placed.z + near, distance * 0.9));
  return {
    left: (placed.x - reach) * scale,
    right: (placed.x + reach) * scale,
    top: -(placed.y + piece.height / 2) * scale,
    bottom: -(placed.y - piece.height / 2) * scale,
  };
}

// The largest box any piece reaches at any scroll position.
export function reachBounds(side = 1, distance = CAMERA_DISTANCE, ending = 'side') {
  const all = { left: 0, right: 0, top: 0, bottom: 0 };
  for (let progress = -1.5; progress <= 1.5; progress += 0.01) {
    const pose = armourPose(progress, side, ending);
    for (const name of ['helmet', 'cuirass']) {
      const box = pieceBounds(name, pose[name], distance);
      all.left = Math.min(all.left, box.left);
      all.right = Math.max(all.right, box.right);
      all.top = Math.min(all.top, box.top);
      all.bottom = Math.max(all.bottom, box.bottom);
    }
    // The katana counts only where it can be seen.
    const katana = pose.katana;
    if (katana.show > 0) {
      const box = katanaBounds(katana, distance, katana.frame && pose.cuirass);
      all.left = Math.min(all.left, box.left);
      all.right = Math.max(all.right, box.right);
      all.top = Math.min(all.top, box.top);
      all.bottom = Math.max(all.bottom, box.bottom);
    }
  }
  return all;
}

// The site's header stays at the top of the screen and covers this many
// pixels of it.
export const HEADER = 72;

// Where the canvas goes and how tall the display is, from where the row's
// parts are on the screen. All rectangles are { left, top, right, bottom } in
// pixels, in any one frame of reference.
//   stage    the row with the room above and below it
//   media    the row's image
//   content  the row's text
// The canvas never reaches the text or leaves the stage, and the display is
// sized so that it never reaches the edge of the canvas.
export function armourLayout({ viewWidth, viewHeight, stage, media, content, stacked, ending = 'side' }) {
  const side = stacked ? 0 : media.left >= content.right ? 1 : -1;
  const guard = 8;
  const canvas = stacked
    ? { left: 0, right: viewWidth, top: stage.top, bottom: media.bottom }
    : {
        left: side === 1 ? content.right + guard : 0,
        right: side === 1 ? viewWidth : content.left - guard,
        top: stage.top,
        bottom: stage.bottom,
      };
  const reach = reachBounds(side, CAMERA_DISTANCE, ending);
  const edge = 6;
  // On a phone the katana stands beside the armour, so the two together are
  // centred on the screen, not the armour alone.
  const across = (canvas.right - canvas.left - edge * 2) / (reach.right - reach.left);
  const anchorX = stacked
    ? canvas.left + edge - reach.left * across
    : (media.left + media.right) / 2;
  const room = {
    left: anchorX - canvas.left - edge,
    right: canvas.right - anchorX - edge,
    height: canvas.bottom - canvas.top - edge * 2,
  };
  const mediaHeight = media.bottom - media.top;
  const height = Math.max(
    0,
    Math.min(
      // Big, but all of it fits on the screen at once, under the header.
      (viewHeight - HEADER) * (stacked && viewHeight > viewWidth ? 0.7 : 0.82),
      room.height / (reach.bottom - reach.top),
      room.left / -reach.left,
      room.right / reach.right
    )
  );
  // Beside the text, it stands centred on the image. Above the text, it
  // stands on the bottom of the image's space, or centred in it if that space
  // is taller than the display.
  const span = (reach.bottom - reach.top) * height;
  let anchorY = (media.top + media.bottom) / 2;
  if (stacked && span > mediaHeight) anchorY = canvas.bottom - edge - reach.bottom * height;
  // Keep every reach inside the canvas, top and bottom.
  anchorY = Math.max(canvas.top + edge - reach.top * height, Math.min(canvas.bottom - edge - reach.bottom * height, anchorY));
  return { side, canvas, anchor: { x: anchorX, y: anchorY }, height };
}
