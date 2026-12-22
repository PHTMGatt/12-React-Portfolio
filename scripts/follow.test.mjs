import assert from 'node:assert/strict';
import test from 'node:test';
import { createFollower } from '../src/utils/follow.js';

test('follow: starts at the first target, at rest', () => {
  const follow = createFollower(250);
  assert.equal(follow.step(0.4, 16), 0.4);
  assert.equal(follow.settled, true);
});

test('follow: glides to a new target without overshoot and settles exactly', () => {
  const follow = createFollower(250);
  follow.step(0, 16);
  let previous = 0;
  let speed = 0;
  let frames = 0;
  while (follow.step(1, 16) !== 1 || !follow.settled) {
    const value = follow.value;
    assert.ok(value >= previous - 1e-12, 'never goes backwards');
    assert.ok(value <= 1, 'never overshoots');
    speed = Math.max(speed, value - previous);
    previous = value;
    frames += 1;
    assert.ok(frames < 300, 'settles within five seconds');
  }
  // No frame jumps by more than a fifth of the way.
  assert.ok(speed < 0.2, `largest step ${speed}`);
});

test('follow: the first frames start gently (no jolt)', () => {
  const follow = createFollower(250);
  follow.step(0, 16);
  const first = follow.step(1, 16);
  const second = follow.step(1, 16);
  // It speeds up from rest rather than leaping on the first frame.
  assert.ok(first < second - first, `first ${first}, second ${second - first}`);
});

test('follow: a stalled frame cannot fling it', () => {
  const follow = createFollower(250);
  follow.step(0, 16);
  const value = follow.step(1, 5000);
  assert.ok(value > 0 && value < 1);
});

test('follow: reset starts again at the next target', () => {
  const follow = createFollower(250);
  follow.step(0, 16);
  follow.step(1, 16);
  follow.reset();
  assert.equal(follow.step(0.3, 16), 0.3);
});
