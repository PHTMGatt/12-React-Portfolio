import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { activeBeat, chooseMode, poseAt, sectionProgress } from '../src/components/Scroll3D/scroll3d.js';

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

test('scroll 3D: the home page only reaches it through the flag alias', async () => {
  const about = await readFile(new URL('../src/pages/About/About.jsx', import.meta.url), 'utf8');
  assert.match(about, /^import Scroll3D from 'scroll3d-entry';$/m);
  assert.doesNotMatch(about, /components\/Scroll3D/, 'no direct import that would ship with the flag off');
  const config = await readFile(new URL('../vite.config.js', import.meta.url), 'utf8');
  assert.match(config, /VITE_SCROLL_3D === 'true'/);
  assert(about.includes("{import.meta.env.VITE_SCROLL_3D === 'true' && <Scroll3D />}"), 'the section renders only when the flag is on');
  assert.match(config, /'entry\.jsx' : 'entry-off\.js'/, 'the flag defaults to the empty entry');
  const off = await import('../src/components/Scroll3D/entry-off.js');
  assert.equal(off.default, null);
});
