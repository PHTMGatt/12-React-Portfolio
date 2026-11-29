// Pure helpers for the 3D featured-work stage: no DOM and no three.js, so the
// node tests cover them directly. Everything the scene draws for a given
// scroll position comes from sceneAt().
//
// Stage units: the stage is the whole pinned area, edge to edge. It is 2 units
// tall and 2 * aspect units wide, centred on the origin, at z = 0. Positive z
// is toward the reader, negative z is further away. The camera looks straight
// at the stage from CAMERA_DISTANCE.

export const CAMERA_DISTANCE = 3.4;
// Scroll distance, in screens, for each equal part of the timeline (the CSS
// track height mirrors the total as --featured3d-travel).
export const SCREENS_PER_PART = 0.5;

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
// Smootherstep: zero speed and zero acceleration at both ends, so a card
// leaves and lands without a visible start or stop.
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const ramp = (from, to, value) => ease(clamp01((value - from) / (to - from)));

// The scroll is cut into parts: a hold for each project with a move between
// each pair. Every part is the same length except the last hold, which is
// longer: that is the finale, where the katana comes out of the last card.
export const FINALE_HOLD = 2.4;
export const timelineParts = (count) => 2 * (count - 1) + FINALE_HOLD;

// Which project is at the front, as a number that glides between whole
// values: 0 while the first is held, 0..1 during the first move, and so on.
export function carouselAt(progress, count = 4) {
  if (count < 2) return 0;
  const scaled = clamp01(progress) * timelineParts(count);
  const part = Math.floor(scaled);
  if (part >= 2 * (count - 1)) return count - 1;
  if (part % 2 === 0) return part / 2;
  return (part - 1) / 2 + ease(scaled - part);
}

// The project whose text and links are current.
export function activeIndex(progress, count = 4) {
  return Math.min(count - 1, Math.max(0, Math.round(carouselAt(progress, count))));
}

// The scroll progress at the middle of a project's hold (where the picker
// sends the reader).
export function progressFor(index, count = 4) {
  if (count < 2) return 0;
  const at = Math.min(count - 1, Math.max(0, index));
  const hold = at === count - 1 ? FINALE_HOLD : 1;
  return (2 * at + hold / 2) / timelineParts(count);
}

// The finale, as two numbers from 0 to 1:
//   build  the katana leaving its place behind the cards and reaching the
//          last card, during the move to that card
//   out    how far through the last card's hold the reader is; the katana
//          keeps coming out of the card, and turning, the whole way
export function finaleAt(progress, count = 4) {
  if (count < 2) return { build: 1, out: clamp01(progress) };
  const scaled = clamp01(progress) * timelineParts(count);
  const start = 2 * (count - 1);
  return {
    build: ramp(start - 0.9, start + 0.1, scaled),
    out: clamp01((scaled - start) / FINALE_HOLD),
  };
}

// Which staging a screen of this size gets.
export function layoutFor(width, height) {
  if (height <= 500 && width > height) return 'landscape';
  if (width <= 760) return 'phone';
  return 'desktop';
}

// One staging per screen shape. x values are fractions of the stage's half
// width (-1 is the left edge of the screen, 1 the right); y, z and lengths are
// stage units (the stage is 2 tall).
//   front   the held card: where its centre sits, how wide it is as a share
//           of the screen's width, and how far toward the reader it floats
//   ring    the other cards wait on a wide ring around the katana: centre,
//           radii, the angle of the first waiting card, their width as a
//           share of the screen's width, and how far they turn inward
//   axis    the katana while the first projects are shown: where it stands,
//           and how far away and how long it is at the start and by the time
//           the last card is next (it grows as the reader goes)
//   finale  the katana coming out of the last card: where it crosses the card
//           (offsets from the card's centre, in stage units), its half length,
//           how far it tips toward the reader, and how far it travels out
export const LAYOUTS = {
  desktop: {
    front: { x: -0.42, y: -0.02, width: 0.4, z: 0.3, yaw: 0.3, pitch: -0.05, roll: -0.014 },
    ring: { x: -0.6, y: 0.14, z: -1.25, rx: 0.5, rz: 1.5, phase: 0.72, width: 0.3, turn: 0.85, spread: 0.3 },
    axis: { x: -0.04, y: 0.02, from: { z: -2.1, length: 0.8 }, to: { z: -0.95, length: 1.02 }, tilt: 0.14, lean: 0.07 },
    finale: { x: 0.16, y: -0.04, length: 1.3, tilt: 1.0, lean: 0.44, from: -0.22, to: 0.8 },
  },
  phone: {
    front: { x: -0.02, y: 0.46, width: 0.9, z: 0.3, yaw: 0.2, pitch: -0.04, roll: -0.012 },
    ring: { x: 0.1, y: 0.62, z: -1.3, rx: 1.15, rz: 1.4, phase: 0.72, width: 0.62, turn: 0.8, spread: 0.2 },
    axis: { x: 0.5, y: 0.5, from: { z: -2.2, length: 0.62 }, to: { z: -1.0, length: 0.74 }, tilt: 0.14, lean: 0.07 },
    finale: { x: 0.06, y: -0.02, length: 0.82, tilt: 1.0, lean: 0.36, from: -0.16, to: 0.55 },
  },
  landscape: {
    front: { x: -0.5, y: -0.04, width: 0.4, z: 0.3, yaw: 0.28, pitch: -0.05, roll: -0.014 },
    ring: { x: -0.64, y: 0.12, z: -1.25, rx: 0.46, rz: 1.5, phase: 0.72, width: 0.28, turn: 0.85, spread: 0.26 },
    axis: { x: -0.1, y: 0, from: { z: -2.1, length: 0.8 }, to: { z: -0.95, length: 1.0 }, tilt: 0.14, lean: 0.07 },
    finale: { x: 0.2, y: -0.02, length: 1.25, tilt: 1.0, lean: 0.44, from: -0.22, to: 0.7 },
  },
};

// A card's width over its height, and its thickness as a share of its width.
export const CARD = { aspect: 16 / 9, thickness: 0.032 };

// Where one card is, given how far it is from the front of the queue
// (`offset`: 0 is the held card, +1 the next one, -1 the one before).
function cardAt(offset, count, layout, aspect) {
  const { front, ring } = layout;
  const theta = (offset * 2 * Math.PI) / count;
  const frontness = (1 + Math.cos(theta)) / 2;
  // 1 while held, falling to 0 a quarter turn away.
  const pop = ramp(0.5, 1, frontness);
  const angle = theta + ring.phase;

  // The held card is placed by where it should appear on screen; undo the
  // perspective so it lands there whatever its depth.
  const near = (CAMERA_DISTANCE - front.z) / CAMERA_DISTANCE;
  const z = mix(ring.z + ring.rz * Math.cos(angle), front.z, pop);
  return {
    x: mix((ring.x + ring.rx * Math.sin(angle)) * aspect, front.x * aspect * near, pop),
    // Waiting cards sit at different heights, so they read as layers.
    y: mix(ring.y + ring.spread * Math.sin(angle * 2 + 0.6), front.y * near, pop),
    z,
    yaw: mix(-ring.turn * Math.sin(angle), front.yaw, pop),
    pitch: mix(0, front.pitch, pop),
    roll: mix(0.06 * Math.sin(theta), front.roll, pop),
    width: mix(ring.width * 2 * aspect, front.width * 2 * aspect * near, pop),
    // Far cards are dimmer: 1 for the held card, down to about a third.
    light: mix(clamp01(0.3 + 0.5 * clamp01((z - (ring.z - ring.rz)) / (2 * ring.rz))), 1, pop),
    pop,
  };
}

// Everything the scene needs for one scroll position.
//   aspect  the stage's width over its height
//   layout  'desktop' | 'phone' | 'landscape'
//   enter   0 as the stage first comes onto the screen, 1 once it is pinned:
//           the katana arrives first, small and far, then the cards
export function sceneAt(progress, { aspect = 1, layout = 'desktop', count = 4, enter = 1 } = {}) {
  const staging = LAYOUTS[layout] || LAYOUTS.desktop;
  const p = clamp01(progress);
  const carousel = carouselAt(p, count);
  const { build, out } = finaleAt(p, count);
  const { axis, finale, front } = staging;

  // 0 at the first project, 1 once the last card is next.
  const approach = count > 2 ? clamp01(carousel / (count - 2)) : 1;
  const near = (CAMERA_DISTANCE - front.z) / CAMERA_DISTANCE;
  const katana = {
    x: mix(axis.x * aspect, front.x * aspect * near + finale.x, build),
    y: mix(axis.y, front.y * near + finale.y, build),
    // Far away at first, nearer with each project, then through the last card.
    z: mix(mix(axis.from.z, axis.to.z, approach), front.z + mix(finale.from, finale.to, ease(out)), build),
    halfLength: mix(mix(axis.from.length, axis.to.length, approach), finale.length, build),
    tilt: mix(axis.tilt, finale.tilt - 0.14 * out, build),
    lean: mix(axis.lean, finale.lean, build),
    // A turn that never stops, so the blade answers the scroll even while a
    // card is held, and a full extra turn through the finale.
    spin: 1.1 * Math.PI * carousel + 1.4 * (p - 0.5) + 2 * Math.PI * out,
  };

  const arrive = ramp(0.05, 0.65, enter);
  katana.z -= (1 - arrive) * 1.6;
  katana.halfLength *= mix(0.4, 1, arrive);

  const cards = [];
  for (let index = 0; index < count; index += 1) {
    const card = cardAt(index - carousel, count, staging, aspect);
    // Each card comes up from further back, the held one last.
    const land = ramp(0.3, 1, enter + 0.06 * Math.abs(index - carousel));
    card.z -= (1 - land) * 1.5;
    card.y -= (1 - land) * 0.3;
    card.light *= land;
    cards.push(card);
  }

  // `forge` is the warm light of the finale.
  return { carousel, active: activeIndex(p, count), build, out, forge: build, katana, cards };
}
