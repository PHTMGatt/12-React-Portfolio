import test from 'node:test';
import assert from 'node:assert/strict';
import { OPEN_FROM, OPEN_TO, TURN, openAmount, shelfPose, shelfSize } from '../src/components/Featured3D/shelf.js';

const count = 3;
const screens = [
  { room: 1160, viewHeight: 900 },
  { room: 780, viewHeight: 390 },
  { room: 358, viewHeight: 844 },
];
const steps = (from, to, by) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);

test('the chosen case faces the reader, level with the page, and the rest are turned', () => {
  for (const screen of screens) {
    const size = shelfSize({ ...screen, count });
    for (let focus = 0; focus < count; focus += 1) {
      const { cases, back } = shelfPose(size, { count, focus });
      assert.equal(back, 0);
      cases.forEach((one, i) => {
        if (i === focus) {
          assert.ok(Math.abs(one.angle) < 1e-9);
          assert.ok(Math.abs(one.z + size.depth / 2) < 1e-9);
          assert.equal(one.shade, 0);
        } else {
          assert.equal(one.angle, i < focus ? TURN : -TURN);
        }
      });
    }
  }
});

test('cases never overlap, come out past the page, or outgrow their space', () => {
  for (const screen of screens) {
    const size = shelfSize({ ...screen, count });
    for (const focus of steps(0, count - 1, 0.05)) {
      for (const open of [0, 0.3, 0.7, 1]) {
        for (const nudges of [[], [1, 1, 1]]) {
          const { cases, total, back } = shelfPose(size, { count, focus, open, nudges });
          for (let i = 1; i < count; i += 1) {
            const before = cases[i - 1].position + cases[i - 1].space / 2;
            const after = cases[i].position - cases[i].space / 2;
            assert.ok(after - before >= size.gap - 1e-6);
          }
          for (const one of cases) assert.ok(one.z <= -size.depth / 2 + 1e-9);
          const shown = (total * size.perspective) / (size.perspective + back);
          assert.ok(shown <= size.length + 1.01, `${shown} in ${size.length}`);
        }
      }
    }
  }
});

test('every case is shut at first, whichever one was chosen', () => {
  const size = shelfSize({ ...screens[0], count });
  for (let focus = 0; focus < count; focus += 1) {
    for (const one of shelfPose(size, { count, focus, open: 0 }).cases) assert.equal(one.angle, -TURN);
  }
  assert.equal(openAmount(OPEN_FROM), 0);
  assert.equal(openAmount(OPEN_TO), 1);
});

test('there is no wave at rest, and it runs along the shelf one case at a time', () => {
  const size = shelfSize({ ...screens[0], count });
  for (const one of shelfPose(size, { count, focus: 0, phase: 2 }).cases) {
    assert.equal(Math.abs(one.lift), 0);
    assert.equal(Math.abs(one.roll), 0);
  }
  const lifts = shelfPose(size, { count, focus: 0, swell: 1, phase: 1 }).cases.map((one) => one.lift);
  assert.equal(new Set(lifts).size, count);
});

test('phones get an upright shelf with edges big enough to tap', () => {
  const phone = shelfSize({ ...screens[2], count });
  assert.equal(phone.upright, true);
  assert.ok(phone.width <= screens[2].room);
  assert.ok(phone.depth >= 44);
  assert.equal(shelfSize({ ...screens[0], count }).upright, false);
});
