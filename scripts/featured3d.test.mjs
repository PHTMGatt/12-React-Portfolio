import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILD_FROM,
  BUILD_TO,
  FLAT_ZONE,
  FULL_SWING,
  OUT_TO,
  VARIANTS,
  cardPose,
  katanaPose,
  rowProgress,
} from '../src/components/Featured3D/featured3d.js';

test('featured 3D: row progress is 0 at the centre of the screen, positive below it', () => {
  assert.equal(rowProgress(450, 0, 900), 0);
  assert.equal(rowProgress(900, 0, 900), 0.5);
  assert.equal(rowProgress(0, 0, 900), -0.5);
  assert.equal(rowProgress(100, 0, 0), 0);
});

test('featured 3D: an image is flat and at full strength while centred', () => {
  for (const variant of VARIANTS) {
    for (const progress of [-FLAT_ZONE, 0, FLAT_ZONE]) {
      const pose = cardPose(progress, variant);
      assert.equal(Math.abs(pose.yaw), 0);
      assert.equal(Math.abs(pose.pitch), 0);
      assert.equal(Math.abs(pose.roll), 0);
      assert.equal(pose.rest, 1);
      assert.ok(pose.lift > 0 && pose.lift < 0.05);
    }
  }
});

test('featured 3D: it swings in wide, tilts away the other way, and never jumps', () => {
  const arriving = cardPose(FULL_SWING, VARIANTS[0]);
  const leaving = cardPose(-FULL_SWING, VARIANTS[0]);
  assert.ok(arriving.yaw > 0.8);
  assert.ok(leaving.yaw < -0.4 && Math.abs(leaving.yaw) < arriving.yaw);
  for (const variant of VARIANTS) {
    let before = cardPose(-1, variant);
    for (let progress = -1; progress <= 1.0001; progress += 0.005) {
      const pose = cardPose(progress, variant);
      for (const key of ['yaw', 'pitch', 'roll', 'lift']) assert.ok(Math.abs(pose[key] - before[key]) < 0.03, `${key} at ${progress}`);
      before = pose;
    }
  }
});

test('featured 3D: every row moves differently, and phones move less', () => {
  const poses = VARIANTS.map((variant) => cardPose(0.4, variant));
  const signatures = new Set(poses.map((pose) => `${pose.yaw.toFixed(2)}:${pose.pitch.toFixed(2)}`));
  assert.equal(signatures.size, VARIANTS.length);
  assert.ok(Math.abs(cardPose(0.4, VARIANTS[0], 0.6).yaw) < Math.abs(poses[0].yaw));
});

test('featured 3D: the katana builds behind the last card, then comes out through it', () => {
  const hidden = katanaPose(BUILD_FROM + 0.1);
  assert.equal(hidden.build, 0);
  assert.equal(hidden.forge, 0);
  assert.ok(hidden.z < 0);
  const built = katanaPose(BUILD_TO);
  assert.equal(built.build, 1);
  assert.equal(built.out, 0);
  const out = katanaPose(OUT_TO);
  assert.equal(out.out, 1);
  assert.ok(out.z > 0.5 && out.z > built.z);
  assert.ok(out.halfLength > 0.5);
  // It keeps turning the whole way out.
  assert.ok(out.spin - built.spin > 6);
  // Past the end it holds its pose, and the forge light dies away.
  assert.equal(katanaPose(OUT_TO - 0.4).z, out.z);
  assert.equal(katanaPose(OUT_TO - 0.4).forge, 0);
});

test('featured 3D: the katana reverses exactly and never jumps', () => {
  let before = katanaPose(1);
  for (let progress = 1; progress >= -1.0001; progress -= 0.005) {
    const pose = katanaPose(progress);
    assert.deepEqual(pose, katanaPose(progress));
    for (const key of ['x', 'y', 'z', 'halfLength', 'tilt', 'lean']) assert.ok(Math.abs(pose[key] - before[key]) < 0.04, `${key} at ${progress}`);
    before = pose;
  }
  assert.ok(katanaPose(0, 'stacked').halfLength < katanaPose(0, 'wide').halfLength);
});
