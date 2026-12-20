import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
import { CAMERA, activeBeat, chooseMode, fitScale, poseAt, sectionProgress } from '../src/components/Scroll3D/scroll3d.js';

const capable = { webgl: true, hardwareConcurrency: 8, deviceMemory: 8 };

test('scroll 3D: capable browsers get the live scene', () => {
  assert.deepEqual(chooseMode(capable), { mode: 'live', reason: 'capable' });
  // Browsers that do not report cores or memory (Safari, Firefox) still qualify.
  assert.equal(chooseMode({ webgl: true }).mode, 'live');
});

test('scroll 3D: every opt-out signal falls back to the still image', () => {
  assert.equal(chooseMode({ ...capable, reducedMotion: true }).reason, 'reduced-motion');
  assert.equal(chooseMode({ ...capable, webgl: false }).reason, 'no-webgl');
  assert.equal(chooseMode({ ...capable, saveData: true }).reason, 'save-data');
  assert.equal(chooseMode({ ...capable, effectiveType: '2g' }).reason, 'slow-network');
  assert.equal(chooseMode({ ...capable, effectiveType: 'slow-2g' }).reason, 'slow-network');
  assert.equal(chooseMode({ ...capable, hardwareConcurrency: 2 }).reason, 'low-power');
  assert.equal(chooseMode({ ...capable, deviceMemory: 2 }).reason, 'low-power');
  assert.equal(chooseMode().mode, 'static');
});

test('scroll 3D: progress runs 0 to 1 across the pinned track', () => {
  // 2600px track, 900px viewport, 68px nav: 1768px of travel.
  assert.equal(sectionProgress(500, 2600, 900, 68), 0);
  assert.equal(sectionProgress(68, 2600, 900, 68), 0);
  assert.equal(sectionProgress(68 - 884, 2600, 900, 68), 0.5);
  assert.equal(sectionProgress(68 - 1768, 2600, 900, 68), 1);
  assert.equal(sectionProgress(-9000, 2600, 900, 68), 1);
  assert.equal(sectionProgress(0, 500, 900, 68), 0, 'a track shorter than the viewport never moves');
});

test('scroll 3D: beats and pose follow progress', () => {
  assert.deepEqual([0, 0.32, 0.34, 0.67, 1].map((p) => activeBeat(p)), [0, 0, 1, 2, 2]);
  const start = poseAt(0);
  const end = poseAt(1);
  assert.notDeepEqual(start, end);
  assert.deepEqual(poseAt(-1), start);
  assert.deepEqual(poseAt(2), end);
  for (const value of Object.values(poseAt(0.5))) assert(Number.isFinite(value));
});

// Where a point along the katana (-1 tip, +1 pommel) lands on the stage for a
// pose, as a fraction of the half width and half height (1 is the edge).
const project = (pose, end, aspect) => {
  const scale = pose.zoom * fitScale(pose, aspect);
  const along = (end - pose.focus) * scale;
  const depth = CAMERA.distance + along * Math.sin(pose.yaw);
  const reach = Math.tan((CAMERA.fov * Math.PI) / 360) * depth;
  return {
    x: (along * Math.cos(pose.yaw) * Math.cos(pose.tilt)) / (reach * aspect),
    y: (along * Math.cos(pose.yaw) * Math.sin(pose.tilt)) / reach,
  };
};

test('scroll 3D: each beat has its own shot, and the model answers every step of scroll', () => {
  const centres = [1 / 6, 0.5, 5 / 6];
  // The close-up belongs to the second beat only.
  const zooms = centres.map((p) => poseAt(p).zoom);
  assert(zooms[1] > 2.5 && zooms[0] < 1.6 && zooms[2] < 1.2, `zoom per beat: ${zooms.map((z) => z.toFixed(2))}`);
  // So does the triangle mesh.
  assert.equal(poseAt(0).wire, 0);
  assert.equal(poseAt(0.45).wire, 1);
  assert.equal(poseAt(0.7).wire, 0);
  assert.equal(poseAt(1).wire, 0);
  // No jumps and no dead stretches: every 1% of scroll turns the model a
  // little, the same going down as coming back up.
  for (let i = 0; i < 100; i += 1) {
    const a = poseAt(i / 100);
    const b = poseAt((i + 1) / 100);
    const turned = Math.abs(b.roll - a.roll) + Math.abs(b.tilt - a.tilt) + Math.abs(b.yaw - a.yaw);
    assert(turned > 0.004, `the model keeps moving at ${i}%`);
    assert(turned < 0.3, `no jump at ${i}% (${turned.toFixed(3)} rad)`);
    assert(Math.abs(b.zoom - a.zoom) < 0.2, `no zoom jump at ${i}%`);
  }
});

test('scroll 3D: the first and last shots keep the whole katana on the stage', () => {
  // Stage shapes from a tall phone (0.7) to a short landscape screen (1.6).
  for (const aspect of [0.7, 0.85, 1, 1.08, 1.35, 1.6]) {
    for (const progress of [0, 0.05, 0.9, 1]) {
      const pose = poseAt(progress, aspect);
      for (const end of [-1, 1]) {
        const { x, y } = project(pose, end, aspect);
        assert(Math.abs(x) <= 0.96 && Math.abs(y) <= 0.96, `aspect ${aspect}, progress ${progress}: end ${end} at ${x.toFixed(2)}, ${y.toFixed(2)}`);
      }
      // ...and fills it: tip to pommel covers most of one side.
      const tip = project(pose, -1, aspect);
      const pommel = project(pose, 1, aspect);
      const span = Math.max(Math.abs(tip.x - pommel.x), Math.abs(tip.y - pommel.y)) / 2;
      assert(span > 0.7, `aspect ${aspect}, progress ${progress}: katana spans ${span.toFixed(2)} of the stage`);
    }
  }
});

test('scroll 3D: the still image matches its markup and budget', async () => {
  const file = new URL('../src/assets/3d/ivory-katana-poster.webp', import.meta.url);
  const { width, height } = await sharp(await readFile(file)).metadata();
  const section = await readFile(new URL('../src/components/Scroll3D/Scroll3DSection.jsx', import.meta.url), 'utf8');
  assert(section.includes(`width="${width}"`) && section.includes(`height="${height}"`), `the poster <img> must say ${width}x${height}`);
  assert((await stat(file)).size <= 30_000, 'still image within 30 kB');
  assert((await stat(new URL('../src/assets/3d/ivory-katana-web.glb', import.meta.url))).size <= 600_000, 'model within 600 kB');
});

test('scroll 3D: the home page only reaches it through the flag alias', async () => {
  const about = await readFile(new URL('../src/pages/About/About.jsx', import.meta.url), 'utf8');
  assert.match(about, /^import Scroll3D from 'scroll3d-entry';$/m);
  assert.doesNotMatch(about, /components\/Scroll3D/, 'no direct import that would ship with the flag off');
  const config = await readFile(new URL('../vite.config.js', import.meta.url), 'utf8');
  assert.match(config, /VITE_SCROLL_3D !== 'false'/, 'on unless the build turns it off');
  assert(about.includes("{import.meta.env.VITE_SCROLL_3D === 'true' && <Scroll3D />}"), 'the section renders only when the flag is on');
  assert.match(config, /'entry\.jsx' : 'entry-off\.js'/, 'flag off resolves to the empty entry');
  // Placed right after the three capability cards.
  assert(about.indexOf('<Scroll3D />') > about.indexOf('aria-labelledby="build-title"'), 'after the capability cards');
  assert(about.indexOf('<Scroll3D />') < about.indexOf('aria-labelledby="about-title"'), 'before the About section');
  const off = await import('../src/components/Scroll3D/entry-off.js');
  assert.equal(off.default, null);
});
