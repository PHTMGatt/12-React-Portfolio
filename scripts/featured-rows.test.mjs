import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PERSPECTIVE,
  ROWS,
  SETTLE_AT,
  SOURCE,
  anchorOffset,
  arriveFrom,
  coverFit,
  eyePoint,
  eyeRange,
  fitStrength,
  liftHeight,
  movePoint,
  pieceBox,
  pieceGone,
  piecePose,
  poseTransform,
  projectRow,
  rowReach,
  rowTravel,
  shaped,
} from '../src/components/Featured3D/rows.js';

// The image's box on the page at the sizes the site is checked at.
const SIZES = [
  { name: '1918x950', width: 574, height: 322, compact: false },
  { name: '1440x900', width: 576.28, height: 323.28, compact: false },
  { name: '390x844', width: 356, height: 199.375, compact: true },
  { name: '844x390', width: 810, height: 454.75, compact: true },
];
const rows = Object.entries(ROWS);
const steps = (count) => Array.from({ length: count + 1 }, (_, index) => index / count);

test('featured rows: every cut is inside the screenshot, and riders are inside the piece they ride on', () => {
  for (const [slug, row] of rows) {
    const byId = new Map(row.pieces.map((piece) => [piece.id, piece]));
    assert.equal(byId.size, row.pieces.length, `${slug}: ids are unique`);
    for (const piece of row.pieces) {
      const [left, top, right, bottom] = piece.rect;
      assert.ok(left >= 0 && top >= 0 && right <= SOURCE.width && bottom <= SOURCE.height && left < right && top < bottom, `${slug}/${piece.id}`);
      assert.match(piece.plate, /^#[0-9a-f]{6}$/);
      const [start, end] = piece.span || [0, 1];
      assert.ok(start >= 0 && end <= 1 && start < end);
      if (piece.on) {
        const parent = byId.get(piece.on);
        assert.ok(parent && row.pieces.indexOf(parent) < row.pieces.indexOf(piece), `${slug}/${piece.id} is listed after ${piece.on}`);
        const [pl, pt, pr, pb] = parent.rect;
        assert.ok(left >= pl && top >= pt && right <= pr && bottom <= pb);
      }
    }
    // Pieces on the same surface never share a pixel, so nothing is doubled.
    for (const a of row.pieces) {
      for (const b of row.pieces) {
        if (a === b || a.on !== b.on) continue;
        const apart = a.rect[2] <= b.rect[0] || b.rect[2] <= a.rect[0] || a.rect[3] <= b.rect[1] || b.rect[3] <= a.rect[1];
        assert.ok(apart, `${slug}: ${a.id} and ${b.id} overlap`);
      }
    }
  }
});

test('featured rows: the image is fitted like object-fit: cover held to the top', () => {
  assert.deepEqual(coverFit(SOURCE.width, SOURCE.height), { scale: 1, x: 0, y: 0 });
  // A slightly wider box: the picture fills the width and loses its bottom.
  const wide = coverFit(576, 324);
  assert.ok(Math.abs(wide.scale - 576 / SOURCE.width) < 1e-12);
  assert.equal(wide.x, 0);
  // A taller box: it fills the height and loses both sides equally.
  const tall = coverFit(400, 400);
  assert.ok(Math.abs(tall.scale - 400 / SOURCE.height) < 1e-12);
  assert.ok(Math.abs(tall.x - (400 - SOURCE.width * tall.scale) / 2) < 1e-9);
});

test('featured rows: piece boxes are whole pixels inside the image', () => {
  for (const size of SIZES) {
    for (const [, row] of rows) {
      for (const piece of row.pieces) {
        const box = pieceBox(piece.rect, size.width, size.height);
        for (const value of Object.values(box)) assert.ok(Number.isInteger(value));
        assert.ok(box.left >= 0 && box.top >= 0 && box.right > box.left && box.bottom > box.top);
        assert.ok(box.right <= Math.ceil(size.width) && box.bottom <= Math.ceil(size.height));
      }
    }
  }
  // Edges on the screenshot's edge stay on the image's edge.
  const all = pieceBox([0, 0, SOURCE.width, SOURCE.height], 576.28, 323.28);
  assert.deepEqual(all, { left: 0, top: 0, right: 577, bottom: 324 });
});

test('featured rows: the timeline starts as the image comes on screen and ends just past the centre', () => {
  // An image shorter than the screen is anchored on its centre.
  assert.equal(anchorOffset(324, 828), 162);
  assert.ok(Math.abs(arriveFrom(324, 828) - (0.5 + 162 / 828)) < 1e-12);
  // One taller than the screen is anchored where its top meets the header.
  assert.equal(anchorOffset(457, 318), 159);
  assert.equal(arriveFrom(457, 318), 1);
  assert.equal(arriveFrom(100, 0), 1);
  const from = arriveFrom(324, 828);
  assert.equal(rowTravel(from + 0.3, from), 0);
  assert.equal(rowTravel(from, from), 0);
  assert.equal(rowTravel(SETTLE_AT, from), 1);
  assert.equal(rowTravel(-0.5, from), 1);
  // Down by the middle of the screen, and down for the rest of the way out.
  assert.ok(SETTLE_AT <= 0 && SETTLE_AT > -0.15);
});

test('featured rows: every piece ends exactly in its place, with no transform left', () => {
  for (const [, row] of rows) {
    for (const compact of [false, true]) {
      for (const raw of row.pieces) {
        const piece = shaped(raw, compact);
        const pose = piecePose(piece, 1);
        for (const [name, value] of Object.entries(pose)) assert.ok(value === 0, `${raw.id}.${name} is ${value}`);
        assert.equal(poseTransform(pose, 576), 'none');
        assert.equal(pieceGone(piece, 0), 1);
        // It starts off the picture.
        assert.ok(piecePose(piece, 0).z > 0);
        assert.notEqual(poseTransform(piecePose(piece, 0), 576), 'none');
      }
    }
  }
});

test('featured rows: the motion follows the travel only, smoothly, and only ever comes down', () => {
  for (const [slug, row] of rows) {
    for (const raw of row.pieces) {
      let previous = piecePose(raw, 0);
      for (const travel of steps(500)) {
        const pose = piecePose(raw, travel);
        assert.deepEqual(pose, piecePose(raw, travel));
        assert.ok(pose.gone <= previous.gone + 1e-12, `${slug}/${raw.id} lifts again at ${travel}`);
        for (const axis of ['x', 'y', 'z']) assert.ok(Math.abs(pose[axis] - previous[axis]) < 0.004, `${raw.id}.${axis} jumps at ${travel}`);
        for (const axis of ['rx', 'ry', 'rz']) assert.ok(Math.abs(pose[axis] - previous[axis]) < 0.5, `${raw.id}.${axis} jumps at ${travel}`);
        previous = pose;
      }
    }
  }
});

test('featured rows: points turn the way CSS turns them', () => {
  const box = { left: 0, top: 0, right: 100, bottom: 50 };
  const still = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  // rotateX(90deg) about the middle: the bottom edge comes toward the reader.
  let moved = movePoint({ x: 50, y: 50 }, { ...still, rx: 90 }, box, [0.5, 0.5], 100);
  near(moved.y, 25);
  near(moved.z, 25);
  // rotateY(90deg) about the left edge: the right edge goes away.
  moved = movePoint({ x: 100, y: 0 }, { ...still, ry: 90 }, box, [0, 0.5], 100);
  near(moved.x, 0);
  near(moved.z, -100);
  // A lift is in shares of the image's width.
  moved = movePoint({ x: 10, y: 10 }, { ...still, x: 0.1, z: 0.2 }, box, [0.5, 0.5], 300);
  near(moved.x, 40);
  near(moved.z, 60);
  near(liftHeight({ ...still, z: 0.2 }, box, [0.5, 0.5], 300), 60);
  assert.equal(liftHeight({ ...still, z: -0.2 }, box, [0.5, 0.5], 300), 0);
});

test('featured rows: a piece nearer the reader is drawn larger, and a rider is higher than what it rides on', () => {
  const row = ROWS['zombies-hub-2'];
  const eye = { x: 288, y: 162 };
  const at = (travel) => new Map(projectRow(row, { width: 576, height: 324, travel, eye }).map((piece) => [piece.id, piece.corners]));
  const lifted = at(0);
  const down = at(1);
  const spanOf = (corners) => Math.max(...corners.map((c) => c.x)) - Math.min(...corners.map((c) => c.x));
  for (const id of ['origins', 'revelations', 'mob']) assert.ok(spanOf(lifted.get(id)) > spanOf(down.get(id)));
  const height = (corners) => corners.reduce((sum, corner) => sum + corner.z, 0) / 4;
  assert.ok(height(lifted.get('stats')) > height(lifted.get('hero')));
  assert.ok(height(lifted.get('cta')) > height(lifted.get('stats')));
  // Down, every corner is on the picture, where pieceBox() puts it.
  for (const piece of row.pieces) {
    const box = pieceBox(piece.rect, 576, 324);
    const corners = down.get(piece.id);
    assert.deepEqual(
      corners.map((corner) => [Math.round(corner.x), Math.round(corner.y), corner.z]),
      [
        [box.left, box.top, 0],
        [box.right, box.top, 0],
        [box.right, box.bottom, 0],
        [box.left, box.bottom, 0],
      ]
    );
  }
  assert.ok(PERSPECTIVE > 1.5);
});

test('featured rows: the eye follows the screen but stays over the image', () => {
  const media = { left: 140, top: 300, right: 716, bottom: 624 };
  const centred = eyePoint(media, 1440, 462);
  assert.equal(centred.y, 162);
  // The screen's middle is to the right of this image: held at 70% across.
  assert.ok(Math.abs(centred.x - 576 * 0.7) < 1e-9);
  const [high, low] = eyeRange(media, 1440);
  assert.ok(Math.abs(high.y + 324 * 0.25) < 1e-9);
  assert.ok(Math.abs(low.y - 324 * 1.25) < 1e-9);
});

test('featured rows: the move is scaled down until nothing reaches past the room around the image', () => {
  for (const [slug, row] of rows) {
    for (const size of SIZES) {
      const media = size.compact
        ? { left: 17, top: 0, right: 17 + size.width, bottom: size.height }
        : { left: 141, top: 0, right: 141 + size.width, bottom: size.height };
      const viewWidth = size.compact ? size.width + 34 : 1440;
      const eyes = eyeRange(media, viewWidth);
      const room = size.compact ? { left: 12, right: 12, top: 25, bottom: 16 } : { left: 132, right: 42, top: 110, bottom: 110 };
      const strength = fitStrength(row, { ...size, eyes, room });
      assert.ok(strength > 0.3 && strength <= 1, `${slug} ${size.name}: strength ${strength}`);
      const reach = rowReach(row, { ...size, eyes, strength });
      for (const side of ['left', 'right', 'top', 'bottom']) assert.ok(reach[side] <= room[side] + 1e-6, `${slug} ${size.name}: ${side} ${reach[side]}`);
      // With no room at all, every piece stays over the image.
      const none = fitStrength(row, { ...size, eyes, room: { left: 0, right: 0, top: 0, bottom: 0 } });
      assert.ok(none < strength || strength === 1);
      const held = rowReach(row, { ...size, eyes, strength: none });
      for (const side of ['left', 'right', 'top', 'bottom']) assert.equal(held[side], 0);
    }
  }
});
