// Pure helpers for the first three featured rows (VITE_FEATURED_3D=true): no
// DOM, so the node tests cover them directly. Each row's screenshot is cut
// into a few real pieces (a hero panel, a card, a sidebar). As the row scrolls
// in, the pieces start lifted off the picture and settle into it; once they
// are down, the row is the plain image again.
//
// Rectangles are in pixels of the source screenshot. Poses are in shares of
// the image's width on the page (x right, y down, z toward the reader) and in
// degrees, the same way round as CSS transforms.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
// Smootherstep: no jolt at either end.
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const RAD = Math.PI / 180;

// Every featured screenshot is this size.
export const SOURCE = { width: 1672, height: 941 };
// The reader's distance from the page, in image widths.
export const PERSPECTIVE = 2.2;
// rowProgress() value at which every piece is down. The row is then just
// above the centre of the screen, and stays the plain image from there on.
export const SETTLE_AT = -0.06;
// A corner radius of FRAME means "the image frame's own corner".
export const FRAME = -1;

// One row per case study. Pieces are listed bottom-up: a piece with `on`
// rides on another piece and is listed after it.
//   rect    [left, top, right, bottom] in the source screenshot
//   radius  one corner radius, or [top-left, top-right, bottom-right, bottom-left]
//   plate   the plain surface left in the picture while the piece is lifted
//   hinge   the point the piece turns about, as shares of its own box
//   from    where it starts; it ends flat in its place
//   span    the part of the row's travel (0 to 1) in which it moves
//   rise    optional: the part of the travel in which it comes out; without
//           it, the piece starts fully out
//   step    true for a large step: it casts its shadow on the page too
//   compact overrides for phones, where the image is narrow and has no margin
export const ROWS = {
  // Two joined steps come out of the picture: the hero panel tips its lower
  // edge toward the reader, and the whole "Pick your next run." section is a
  // nearer step below it. The three cards stay on their step, barely raised.
  //   settle  rowProgress() value at which everything is down again
  //   follow  how far the eye follows the screen: less keeps the steps joined
  'zombies-hub-2': {
    settle: -0.4,
    follow: 0.3,
    pieces: [
      {
        id: 'hero',
        step: true,
        rect: [178, 133, 1507, 643],
        radius: 16,
        plate: '#020912',
        hinge: [0.5, 0],
        rise: [0.04, 0.38],
        from: { y: 0.018, z: 0.27, rx: 12 },
        span: [0.49, 0.96],
        compact: { from: { y: 0.004, z: 0.06, rx: 8 } },
      },
      { id: 'stats', on: 'hero', rect: [1024, 545, 1454, 622], radius: 12, plate: '#030c15', rise: [0.14, 0.42], from: { z: 0.012 }, span: [0.49, 0.96] },
      { id: 'cta', on: 'hero', rect: [251, 550, 470, 604], radius: 10, plate: '#020c16', rise: [0.14, 0.42], from: { z: 0.02 }, span: [0.49, 0.96] },
      {
        id: 'group',
        step: true,
        rect: [166, 662, 1518, 914],
        radius: 16,
        plate: '#020912',
        hinge: [0.5, 0],
        rise: [0.08, 0.42],
        from: { y: -0.012, z: 0.5, rx: 16 },
        span: [0.53, 1],
        compact: { from: { z: 0.15, rx: 12 } },
      },
      { id: 'origins', on: 'group', rect: [171, 739, 611, 908], radius: 12, plate: '#020912', rise: [0.18, 0.44], from: { z: 0.008 }, span: [0.48, 0.92] },
      { id: 'revelations', on: 'group', rect: [625, 739, 1059, 908], radius: 12, plate: '#020912', rise: [0.2, 0.46], from: { z: 0.008 }, span: [0.48, 0.92] },
      { id: 'mob', on: 'group', rect: [1072, 739, 1513, 908], radius: 12, plate: '#020912', rise: [0.22, 0.48], from: { z: 0.008 }, span: [0.48, 0.92] },
    ],
  },
};

// How far a row's image has to go: 0 when it is centred under the header, or,
// if it is taller than the screen, when its top is at the header.
export function anchorOffset(mediaHeight, viewHeight) {
  return Math.min(mediaHeight, viewHeight) / 2;
}

// rowProgress() value at which the image's top edge comes onto the screen.
// The pieces start to move there.
export function arriveFrom(mediaHeight, viewHeight) {
  if (viewHeight <= 0) return 1;
  return Math.max(SETTLE_AT + 0.4, 0.5 + anchorOffset(mediaHeight, viewHeight) / viewHeight);
}

// 0 while the row is still below the screen, 1 once every piece is down.
export function rowTravel(progress, from, to = SETTLE_AT) {
  return clamp01((from - progress) / (from - to));
}

// How the browser fits the screenshot to its box: `object-fit: cover`, held
// to the top (see .project-shot in Global.css).
export function coverFit(width, height, source = SOURCE) {
  const scale = Math.max(width / source.width, height / source.height);
  return { scale, x: (width - source.width * scale) / 2, y: 0 };
}

// A piece's box on the page, in whole pixels from the image's top-left
// corner, so the piece's copy of the image lands on the same pixels as the
// image under it.
export function pieceBox(rect, width, height, source = SOURCE) {
  const fit = coverFit(width, height, source);
  const edge = (value, offset, limit, end) => {
    const placed = Math.round(value * fit.scale + offset);
    // An edge on the screenshot's edge is on the image's edge.
    if (end) return Math.max(placed, Math.ceil(limit));
    return Math.min(Math.max(0, placed), Math.ceil(limit));
  };
  const [left, top, right, bottom] = rect;
  return {
    left: left <= 0 ? 0 : edge(left, fit.x, width, false),
    top: top <= 0 ? 0 : edge(top, fit.y, height, false),
    right: edge(right, fit.x, width, right >= source.width),
    bottom: edge(bottom, fit.y, height, bottom >= source.height),
  };
}

// The piece as it is drawn on a phone or beside the text.
export function shaped(piece, compact) {
  return compact && piece.compact ? { ...piece, ...piece.compact } : piece;
}

// 1 while the piece is fully lifted, 0 once it is down.
export function pieceGone(piece, travel) {
  const [start, end] = piece.span || [0, 1];
  return 1 - ease(clamp01((travel - start) / (end - start)));
}

// 0 while the piece is still flush with the picture, 1 once it is fully out.
export function pieceRise(piece, travel) {
  if (!piece.rise) return 1;
  const [start, end] = piece.rise;
  return ease(clamp01((travel - start) / (end - start)));
}

// Where a piece is for a given travel. `strength` scales the whole move down
// where there is little room around the image.
export function piecePose(piece, travel, strength = 1) {
  const gone = pieceGone(piece, travel);
  const amount = gone * strength;
  const from = piece.from || {};
  return {
    gone,
    x: (from.x || 0) * amount,
    y: (from.y || 0) * amount,
    z: (from.z || 0) * amount,
    rx: (from.rx || 0) * amount,
    ry: (from.ry || 0) * amount,
    rz: (from.rz || 0) * amount,
  };
}

// The CSS transform for a pose, on an image `width` pixels wide.
export function poseTransform(pose, width) {
  if (!pose.gone) return 'none';
  const px = (value) => `${(value * width).toFixed(2)}px`;
  const turn = (name, value) => (value ? ` ${name}(${value.toFixed(3)}deg)` : '');
  return `translate3d(${px(pose.x)},${px(pose.y)},${px(pose.z)})${turn('rotateX', pose.rx)}${turn('rotateY', pose.ry)}${turn('rotateZ', pose.rz)}`;
}

// A point on a piece, moved by the piece's pose. The point and the result are
// in pixels from the piece's top-left corner; z is toward the reader.
export function movePoint(point, pose, box, hinge, width) {
  const pivot = { x: (box.right - box.left) * hinge[0], y: (box.bottom - box.top) * hinge[1] };
  let x = point.x - pivot.x;
  let y = point.y - pivot.y;
  let z = point.z || 0;
  // CSS applies the last-written turn first: Z, then Y, then X.
  let cos = Math.cos(pose.rz * RAD);
  let sin = Math.sin(pose.rz * RAD);
  [x, y] = [x * cos - y * sin, x * sin + y * cos];
  cos = Math.cos(pose.ry * RAD);
  sin = Math.sin(pose.ry * RAD);
  [x, z] = [x * cos + z * sin, -x * sin + z * cos];
  cos = Math.cos(pose.rx * RAD);
  sin = Math.sin(pose.rx * RAD);
  [y, z] = [y * cos - z * sin, y * sin + z * cos];
  return { x: x + pivot.x + pose.x * width, y: y + pivot.y + pose.y * width, z: z + pose.z * width };
}

// How high the middle of a piece is above the surface it lifts from, in
// pixels. Its shadow is drawn from this.
export function liftHeight(pose, box, hinge, width) {
  const middle = { x: (box.right - box.left) / 2, y: (box.bottom - box.top) / 2 };
  return Math.max(0, movePoint(middle, pose, box, hinge, width).z);
}

// Where the reader's eye is over the image, in pixels from its top-left
// corner. It follows the middle of the screen, so lifted pieces shift against
// the picture as the page scrolls, but only so far: a piece never swings a
// long way off the image.
export function eyePoint(media, viewWidth, viewCentreY) {
  const width = media.right - media.left;
  const height = media.bottom - media.top;
  const hold = (value, low, high) => Math.min(high, Math.max(low, value));
  return {
    x: hold(viewWidth / 2 - media.left, width * 0.3, width * 0.7),
    y: hold(viewCentreY - media.top, -height * 0.25, height * 1.25),
  };
}

// The four corners of every piece on the screen, for one travel and one eye
// point: [{ id, corners: [{ x, y }] }], in pixels from the image's top-left.
export function projectRow(row, { width, height, travel, strength = 1, eye, compact = false }) {
  const distance = width * PERSPECTIVE;
  const placed = new Map();
  const out = [];
  for (const raw of row.pieces) {
    const piece = shaped(raw, compact);
    const box = pieceBox(piece.rect, width, height);
    const pose = piecePose(piece, travel, strength);
    const hinge = piece.hinge || [0.5, 0.5];
    const parent = piece.on ? placed.get(piece.on) : null;
    // Into the image's frame of reference, through every piece it rides on.
    const lift = (point) => {
      const moved = movePoint(point, pose, box, hinge, width);
      const inParent = { x: moved.x + box.left - (parent ? parent.box.left : 0), y: moved.y + box.top - (parent ? parent.box.top : 0), z: moved.z };
      return parent ? parent.lift(inParent) : inParent;
    };
    placed.set(piece.id, { box, lift });
    const w = box.right - box.left;
    const h = box.bottom - box.top;
    const corners = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ].map((corner) => {
      const at = lift(corner);
      const scale = distance / (distance - Math.min(at.z, distance * 0.9));
      return { x: eye.x + (at.x - eye.x) * scale, y: eye.y + (at.y - eye.y) * scale, z: at.z };
    });
    out.push({ id: piece.id, corners });
  }
  return out;
}

// The furthest any piece reaches beyond each edge of the image, in pixels,
// over the whole of the row's travel and wherever the eye is.
export function rowReach(row, { width, height, strength = 1, eyes, compact = false }) {
  const reach = { left: 0, top: 0, right: 0, bottom: 0 };
  for (const eye of eyes) {
    for (let step = 0; step <= 40; step += 1) {
      for (const { corners } of projectRow(row, { width, height, travel: step / 40, strength, eye, compact })) {
        for (const corner of corners) {
          reach.left = Math.max(reach.left, -corner.x);
          reach.top = Math.max(reach.top, -corner.y);
          reach.right = Math.max(reach.right, corner.x - width);
          reach.bottom = Math.max(reach.bottom, corner.y - height);
        }
      }
    }
  }
  return reach;
}

// The eye points to allow for: it stays where it is sideways, and runs the
// full height it can as the page scrolls.
export function eyeRange(media, viewWidth) {
  const height = media.bottom - media.top;
  const high = eyePoint(media, viewWidth, media.top - height * 2);
  const low = eyePoint(media, viewWidth, media.bottom + height * 2);
  return [high, low];
}

// The largest strength, up to 1, at which no piece reaches further than the
// room there is around the image: { left, top, right, bottom } in pixels.
export function fitStrength(row, { width, height, eyes, room, compact = false }) {
  const fits = (strength) => {
    const reach = rowReach(row, { width, height, strength, eyes, compact });
    return reach.left <= room.left && reach.top <= room.top && reach.right <= room.right && reach.bottom <= room.bottom;
  };
  if (fits(1)) return 1;
  let low = 0;
  let high = 1;
  for (let turn = 0; turn < 12; turn += 1) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}
