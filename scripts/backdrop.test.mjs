import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { HALF_HEIGHT, LENGTH, STRENGTH, backdropPose, fallProgress } from '../src/components/KatanaBackdrop/backdrop.js';

const steps = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

test('backdrop: progress runs from the first featured row to the hand-off', () => {
  const box = { first: { top: 1000, bottom: 1600 }, last: { top: 4000, bottom: 4800 }, viewHeight: 900, handOff: 0.17 };
  assert.equal(fallProgress({ ...box, scrollY: 1300 - 450 }), 0);
  assert.equal(fallProgress({ ...box, scrollY: 4400 - 450 - 0.17 * 900 }), 1);
});

test('backdrop: faint, hidden outside its run, and never jumps', () => {
  for (const aspect of [16 / 9, 0.46]) {
    assert.equal(backdropPose(-0.2, aspect).opacity, 0);
    assert.equal(backdropPose(1.2, aspect).opacity, 0);
    let before = backdropPose(0, aspect);
    for (const p of steps(0, 1, 0.002)) {
      const pose = backdropPose(p, aspect);
      assert.ok(pose.opacity <= STRENGTH + 1e-9, 'never stronger than STRENGTH');
      for (const key of ['x', 'y', 'z', 'tilt', 'yaw', 'roll']) assert.ok(Math.abs(pose[key] - before[key]) < 0.05, `${key} at ${p}`);
      // Always broadside: turned to face the reader, only its pommel would show.
      assert.ok(Math.abs(Math.cos(pose.yaw)) > 0.9, `the blade is seen at full length at ${p}`);
      // Its middle stays on the screen while it can be seen.
      if (pose.opacity > 0.05) assert.ok(Math.abs(pose.y) < HALF_HEIGHT + LENGTH / 2 && Math.abs(pose.x) < HALF_HEIGHT * aspect);
      before = pose;
    }
  }
  // Point down at the end.
  assert.ok(Math.sin(backdropPose(1).tilt) > 0.99);
});

test('backdrop: under every row, hidden from assistive technology', async () => {
  const css = await readFile(new URL('../src/components/KatanaBackdrop/KatanaBackdrop.css', import.meta.url), 'utf8');
  assert.match(css, /z-index:\s*-1/);
  assert.match(css, /pointer-events:\s*none/);
  const jsx = await readFile(new URL('../src/components/KatanaBackdrop/KatanaBackdrop.jsx', import.meta.url), 'utf8');
  assert.match(jsx, /aria-hidden="true"/);
  const aboutCss = await readFile(new URL('../src/pages/About/About.css', import.meta.url), 'utf8');
  assert.match(aboutCss, /\.work-showcase\s*{[^}]*isolation:\s*isolate/);
});
