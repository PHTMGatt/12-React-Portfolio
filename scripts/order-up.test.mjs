import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS, PLATES, ROLL, boardPose, contour, dither, rollRadius } from '../src/concepts/orderUp.js';

test('the roll only gets thinner, and is gone when the paper runs out', () => {
  assert.equal(rollRadius(0), ROLL);
  assert.equal(rollRadius(1), 0);
  for (let used = 0.05; used <= 1; used += 0.05) assert.ok(rollRadius(used) < rollRadius(used - 0.05));
});

test('seven boards cover the window, then all of them end below it', () => {
  assert.equal(BOARDS, 7);
  const drop = 300;
  for (let i = 0; i < BOARDS; i += 1) {
    assert.equal(boardPose(i, 0, drop).y, 0);
    assert.ok(boardPose(i, 1, drop).y >= drop - BOARDS * 7);
    for (let p = 0.02; p <= 1; p += 0.02) {
      assert.ok(boardPose(i, p, drop).y >= boardPose(i, p - 0.02, drop).y - 1e-9);
    }
  }
});

test('every plate of the green is inside the one under it', () => {
  const widths = Array.from({ length: PLATES }, (_, level) => {
    const xs = contour(level).slice(1, -1).split('L').map((point) => Number(point.split(' ')[0]));
    return [Math.min(...xs), Math.max(...xs)];
  });
  for (let i = 1; i < PLATES; i += 1) {
    assert.ok(widths[i][0] > widths[i - 1][0] && widths[i][1] < widths[i - 1][1]);
  }
});

test('a printed picture is only black and white, and keeps its dark and light parts', () => {
  const width = 24;
  const grey = Array.from({ length: width * width }, (_, i) => (i % width < width / 2 ? 40 : 215));
  const out = dither(grey, width, width);
  assert.ok(out.every((dot) => dot === 0 || dot === 255));
  const light = (from, to) => out.filter((dot, i) => i % width >= from && i % width < to && dot).length;
  assert.ok(light(width / 2, width) > light(0, width / 2) * 3);
});
