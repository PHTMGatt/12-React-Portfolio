import assert from 'node:assert/strict';
import test from 'node:test';
import { cutLine, slashPose, slashState } from '../src/components/KatanaBackdrop/slash.js';

const steps = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

test('slash: cuts down through the image, tears, and leaves it whole within a screen', () => {
  assert.deepEqual(slashState(0.6), { weight: 0, sweep: 0, split: 0, line: 0 });
  const mid = slashState(0.13);
  assert.ok(mid.weight === 1 && mid.sweep > 0.3 && mid.sweep < 0.7 && mid.split === 0);
  assert.ok(slashState(-0.15).split > 0.95);
  const after = slashState(-0.3);
  assert.deepEqual(after, { weight: 0, sweep: 1, split: 0, line: 0 });
});

test('slash: a pure function of position (no lag, no overshoot), and it only goes down', () => {
  const media = { left: 100, right: 700, top: 300, bottom: 637 };
  for (const dir of [1, -1]) {
    let before = -Infinity;
    for (const m of steps(0.5, -0.4, -0.01)) {
      const state = slashState(m);
      assert.deepEqual(state, slashState(m));
      const pose = slashPose(state, media, 1200, 900, dir);
      // The blade points down its cut: hilt up (y up in the scene).
      // Diagonal, never flat: 35 to 55 degrees from level.
      const level = Math.abs((Math.atan(Math.sin(pose.tilt) / Math.cos(pose.tilt)) * 180) / Math.PI);
      assert.ok(level >= 35 && level <= 55, `angle ${level} at ${m}`);
      assert.ok(Math.sin(pose.tilt) > 0, 'hilt up');
      // Its point never goes back up the image as the page scrolls down.
      assert.ok(state.sweep >= before - 1e-12);
      before = state.sweep;
    }
    const line = cutLine(dir);
    // dir 1 runs top right to bottom left; -1 the mirror (the zig-zag).
    assert.ok(dir > 0 ? line.top > line.bottom : line.top < line.bottom);
  }
});
