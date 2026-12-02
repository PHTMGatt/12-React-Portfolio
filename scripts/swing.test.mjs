import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FACING,
  LEAVE,
  LEAVE_TO,
  OPEN_FROM,
  OPEN_TO,
  PERSPECTIVE,
  POP,
  REST,
  SHUT,
  bleed,
  swingPose,
  swingSize,
} from '../src/components/Featured3D/swing.js';

const rooms = [300, 358, 560, 780];
const progresses = Array.from({ length: 81 }, (_, i) => 1 - i * 0.025);

// Where the case's corners are drawn, from the middle of its stage.
function corners(size, pose) {
  const turn = (pose.angle * Math.PI) / 180;
  const found = [];
  for (const x of [-size.width / 2, size.width / 2]) {
    for (const z of [-size.depth / 2, size.depth / 2]) {
      const depth = -x * Math.sin(turn) + z * Math.cos(turn) + pose.z;
      const scale = PERSPECTIVE / (PERSPECTIVE - depth);
      const across = (x * Math.cos(turn) + z * Math.sin(turn) + pose.x) * scale;
      found.push({ across, up: (size.height / 2) * scale, depth });
    }
  }
  return found;
}

test('a case never leaves its own space, so it cannot reach the text', () => {
  for (const room of rooms) {
    const size = swingSize(room);
    for (const side of [1, -1]) {
      for (const progress of progresses) {
        for (const face of [0, 0.5, 1]) {
          for (const corner of corners(size, swingPose(size, { progress, side, face }))) {
            assert.ok(Math.abs(corner.across) <= room / 2 + bleed(room), `${corner.across} in ${room}`);
            assert.ok(corner.up <= size.stage / 2);
            assert.ok(corner.depth <= POP + 1e-6);
          }
        }
      }
    }
  }
});

test('it starts edge-on, opens as it scrolls in, and only ever turns one way', () => {
  const size = swingSize(560);
  const at = (progress) => swingPose(size, { progress }).angle;
  assert.equal(at(OPEN_FROM), SHUT);
  assert.ok(Math.abs(at(OPEN_TO) - REST) < 1e-9);
  assert.ok(Math.abs(at(LEAVE_TO) - LEAVE) < 1e-9);
  for (let i = 1; i < progresses.length; i += 1) assert.ok(at(progresses[i]) <= at(progresses[i - 1]) + 1e-9);
});

test('the outer edge stays where it is while the case swings open', () => {
  const size = swingSize(560);
  const edge = (progress) => {
    const pose = swingPose(size, { progress });
    return pose.x - (size.width / 2) * Math.cos((pose.angle * Math.PI) / 180);
  };
  for (const progress of [0.5, 0.4, 0.3, 0.2, 0.1]) assert.ok(Math.abs(edge(progress) - edge(OPEN_TO)) < 1e-6);
});

test('a row the other way round is its mirror image', () => {
  const size = swingSize(560);
  for (const progress of [0.4, 0.2, 0, -0.3]) {
    const one = swingPose(size, { progress, side: 1 });
    const other = swingPose(size, { progress, side: -1 });
    assert.equal(one.angle, -other.angle);
    assert.equal(Math.abs(one.x), Math.abs(other.x));
    assert.equal(one.z, other.z);
  }
});

test('the name shows on the edge of a shut case, and is gone once it is open', () => {
  const size = swingSize(560);
  assert.equal(swingPose(size, { progress: OPEN_FROM }).name, 1);
  for (const progress of [OPEN_TO, 0, LEAVE_TO]) assert.equal(swingPose(size, { progress }).name, 0);
});

test('pointing at a case turns an open one almost flat, and leaves a shut one alone', () => {
  const size = swingSize(560);
  assert.ok(Math.abs(swingPose(size, { progress: 0, face: 1 }).angle - FACING) < 1e-9);
  assert.equal(swingPose(size, { progress: 1, face: 1 }).angle, SHUT);
});
