import assert from 'node:assert/strict';
import test from 'node:test';
import { openingPose, scrollProgress } from '../src/components/Opening/openingPose.js';

const from = { x: 1040, y: 430, size: 720 };
const to = { x: 1080, y: 450, size: 380 };

test('scroll progress stays between 0 and 1', () => {
  assert.equal(scrollProgress(-40, 900), 0);
  assert.equal(scrollProgress(450, 900), 0.5);
  assert.equal(scrollProgress(5000, 900), 1);
  assert.equal(scrollProgress(100, 0), 0);
});

test('the helmet starts on the hero slot and lands exactly on the dock', () => {
  const start = openingPose(0, from, to);
  const end = openingPose(1, from, to);
  assert.deepEqual([start.x, start.y, start.size], [from.x, from.y, from.size]);
  assert.ok(Math.abs(end.x - to.x) + Math.abs(end.y - to.y) + Math.abs(end.size - to.size) < 1e-9);
});

test('it moves smoothly: no jump between neighbouring scroll positions', () => {
  let last = openingPose(0, from, to);
  for (let step = 1; step <= 1000; step += 1) {
    const next = openingPose(step / 1000, from, to);
    assert.ok(Math.abs(next.yaw - last.yaw) < 0.02, `yaw jumps at ${step}`);
    assert.ok(Math.abs(next.size - last.size) < 2, `size jumps at ${step}`);
    last = next;
  }
});

test('its shadow is gone by the time projects are underneath', () => {
  assert.equal(openingPose(0, from, to).shadow, 1);
  assert.equal(openingPose(0.4, from, to).shadow, 0);
});

test('on phones it stays on its slot and casts no shadow on the text below', () => {
  for (const p of [0, 0.5, 1]) {
    const pose = openingPose(p, from, from, { turns: false });
    assert.deepEqual([pose.x, pose.y, pose.size, pose.shadow], [from.x, from.y, from.size, 0]);
  }
});
