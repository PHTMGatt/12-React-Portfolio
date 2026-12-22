import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { chooseMode, showsPicture } from '../src/components/ArmourShowcase/mode.js';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const capable = { webgl: true, hardwareConcurrency: 8, deviceMemory: 8 };

test('scroll 3D: capable browsers get the live scene', () => {
  assert.deepEqual(chooseMode(capable), { mode: 'live', reason: 'capable' });
  // Browsers that do not report cores or memory (Safari, Firefox) still qualify.
  assert.equal(chooseMode({ webgl: true }).mode, 'live');
});

test('scroll 3D: every opt-out signal keeps the pictures', () => {
  assert.equal(chooseMode({ ...capable, reducedMotion: true }).reason, 'reduced-motion');
  assert.equal(chooseMode({ ...capable, webgl: false }).reason, 'no-webgl');
  assert.equal(chooseMode({ ...capable, saveData: true }).reason, 'save-data');
  assert.equal(chooseMode({ ...capable, effectiveType: '2g' }).reason, 'slow-network');
  assert.equal(chooseMode({ ...capable, effectiveType: 'slow-2g' }).reason, 'slow-network');
  assert.equal(chooseMode({ ...capable, hardwareConcurrency: 2 }).reason, 'low-power');
  assert.equal(chooseMode({ ...capable, deviceMemory: 2 }).reason, 'low-power');
  assert.equal(chooseMode().mode, 'static');
});

// Bryen saw the row's old picture flash up before the armour (2026-12-22).
test('scroll 3D: the armour row never shows its picture while the armour is on its way, or in place', async () => {
  assert.equal(showsPicture('deciding'), false);
  assert.equal(showsPicture(chooseMode(capable).reason), false);
  for (const reason of ['reduced-motion', 'no-webgl', 'save-data', 'slow-network', 'low-power', 'no-model', 'scene-failed', 'display-failed']) {
    assert.equal(showsPicture(reason), true, `${reason} keeps the picture`);
  }
  // Not hidden, not faded: it is not on the page, so it is never fetched.
  assert.match(await read('src/components/ArmourShowcase/ArmourShowcase.jsx'), /picture=\{picture\}/);
  assert.match(await read('src/components/FeaturedStudy/FeaturedStudy.jsx'), /\{picture && \(\s*<ProjectImage/);
});

test('scroll 3D: the katana model stays within its budget', async () => {
  assert((await stat(new URL('../src/assets/3d/ivory-katana-web.glb', import.meta.url))).size <= 600_000, 'model within 600 kB');
});

test('scroll 3D: the home page takes its 3D from the switch, so one flag turns all of it off', async () => {
  const about = await read('src/pages/About/About.jsx');
  assert.match(about, /from 'scroll3d-entry'/);
  assert.doesNotMatch(about, /components\/(?:ArmourShowcase|KatanaBackdrop)/, 'no way around the switch');
  const off = await read('src/components/Scroll3D/entry-off.js');
  assert.doesNotMatch(off, /ArmourShowcase|KatanaBackdrop\/|three/, 'the off side names no 3D file');
  for (const name of ['KatanaBackdrop', 'ShowcaseRow']) {
    assert(off.includes(name) && (await read('src/components/Scroll3D/entry.jsx')).includes(name), `both sides export ${name}`);
  }
  assert.match(await read('vite.config.js'), /VITE_SCROLL_3D !== 'false'/);
});

test('scroll 3D: three.js stays out of the first download', async () => {
  for (const path of ['src/components/ArmourShowcase/ArmourShowcase.jsx', 'src/components/KatanaBackdrop/KatanaBackdrop.jsx', 'src/components/ArmourShowcase/ArmourCanvas.jsx']) {
    assert.doesNotMatch(await read(path), /^import .*(?:from 'three|Scene\.js')/m, `${path} loads its scene on demand`);
  }
});
