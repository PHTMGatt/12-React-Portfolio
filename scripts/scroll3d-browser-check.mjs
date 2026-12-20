import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { assertPortfolioTarget } from './target-check.mjs';

// Checks the scroll-driven 3D prototype on a VITE_SCROLL_3D=true preview build:
//   node scripts/scroll3d-browser-check.mjs http://127.0.0.1:4175
// - capable browser: three.js loads only near the section, the canvas draws,
//   and the pose changes with scroll; no console errors or sideways overflow
// - reduced motion, no WebGL, low-power device: still image, no three.js
// Screenshots go to artifacts/scroll3d/.
const base = process.argv[2] || process.env.SCROLL3D_BASE_URL || 'http://127.0.0.1:4175';
await assertPortfolioTarget(base);

const viewports = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '390x844', width: 390, height: 844, mobile: true },
  { name: '844x390', width: 844, height: 390, mobile: true },
];

// CI has no GPU: allow Chromium's software WebGL renderer.
const args = ['--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ headless: true, args }).catch(() => chromium.launch({ headless: true, channel: 'chrome', args }));
await fs.mkdir('artifacts/scroll3d', { recursive: true });

const open = async (viewport, { reducedMotion = 'no-preference', init } = {}) => {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    isMobile: Boolean(viewport.mobile),
    hasTouch: Boolean(viewport.mobile),
    deviceScaleFactor: viewport.mobile ? 2 : 1,
    reducedMotion,
  });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  const sceneRequests = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (/katanaScene|\.glb/.test(request.url())) sceneRequests.push(request.url());
  });
  await page.goto(`${base}/`);
  await page.locator('h1').first().waitFor();
  return { context, page, errors, sceneRequests };
};

// The section mounts only when the reader is about two screens away: scroll to
// the capability cards (just above it) and wait for it.
const reach = async (page) => {
  await page.locator('.capabilities').scrollIntoViewIfNeeded();
  await page.locator('[data-scroll3d-state]').waitFor({ state: 'attached', timeout: 10000 });
};

// Bright pixels in a screenshot of the canvas (the stage behind it is dark in
// both themes): proves the model was drawn, a hash of them shows whether the
// pose changed, and any on an edge mean the model runs off the stage. The
// progress rail sits over the canvas, so hide it (and the caption) for the shot
// or it would count as the model.
const canvasSignature = async (page) => {
  const overlays = page.locator('.scroll3d__stage figcaption, .scroll3d__rail');
  await overlays.evaluateAll((nodes) => nodes.forEach((node) => { node.style.visibility = 'hidden'; }));
  const png = await page.locator('.scroll3d__canvas').screenshot();
  await overlays.evaluateAll((nodes) => nodes.forEach((node) => { node.style.visibility = ''; }));
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let painted = 0;
  let sum = 0;
  let edge = 0;
  const mask = new Uint8Array(info.width * info.height);
  for (let i = 0; i < data.length; i += info.channels) {
    const light = (data[i] + data[i + 1] + data[i + 2]) / 3;
    if (light > 90) {
      painted += 1;
      mask[i / info.channels] = 1;
      sum = (sum * 31 + i) % 1000000007;
      const pixel = i / info.channels;
      const x = pixel % info.width;
      const y = Math.floor(pixel / info.width);
      if (x < 3 || x >= info.width - 3 || y < 3 || y >= info.height - 3) edge += 1;
    }
  }
  return { painted, sum, edge, mask };
};

// The model eases toward its pose and only stops drawing once it arrives. On
// a busy or throttled machine a fixed wait can catch the last pixel of the
// move, so for exact comparisons read until two shots in a row agree.
const settledSignature = async (page) => {
  let previous = await canvasSignature(page);
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(300);
    const next = await canvasSignature(page);
    if (next.sum === previous.sum && next.painted === previous.painted) return next;
    previous = next;
  }
  return previous;
};

const scrollToProgress = async (page, progress) => {
  await page.evaluate((p) => {
    const track = document.querySelector('.scroll3d__track');
    const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0;
    const top = track.getBoundingClientRect().top + scrollY;
    const travel = track.offsetHeight - (innerHeight - nav);
    scrollTo(0, top - nav + travel * p);
  }, progress);
  // The model eases toward the scroll position; give it time to arrive.
  await page.waitForTimeout(1400);
};

const activeBeat = (page) => page.locator('.scroll3d__beat[data-active] h3').textContent();

try {
  for (const viewport of viewports) {
    const { context, page, errors, sceneRequests } = await open(viewport);
    await page.waitForTimeout(1000);
    assert.equal(sceneRequests.length, 0, `${viewport.name}: 3D must not load at the top of the page`);
    assert.equal(await page.locator('[data-scroll3d-state]').count(), 0, `${viewport.name}: section waits until the reader is near`);
    await reach(page);
    const section = page.locator('[data-scroll3d-state]');
    assert.equal(await section.getAttribute('data-scroll3d-state'), 'live', `${viewport.name}: capable browser gets the live scene`);

    await scrollToProgress(page, 0);
    await page.locator('.scroll3d__stage.is-ready').waitFor({ timeout: 20000 });
    await page.waitForTimeout(600); // let the poster-to-canvas fade finish
    assert(sceneRequests.some((url) => url.endsWith('.glb')), `${viewport.name}: model loaded near the section`);
    await page.screenshot({ path: `artifacts/scroll3d/live-${viewport.name}-start.png` });
    const start = await settledSignature(page);
    assert(start.painted > 100, `${viewport.name}: canvas drew the model (${start.painted} painted px)`);

    // One shot per beat: the whole katana, a close-up of the guard that runs
    // off the stage on purpose, then the whole katana again.
    assert.equal(start.edge, 0, `${viewport.name}: the opening shot keeps the whole katana on the stage (${start.edge} px on the edge)`);
    assert.equal(await activeBeat(page), 'Made with Meshy AI', `${viewport.name}: first beat active at the start`);

    for (const progress of [0.25, 0.75]) {
      await scrollToProgress(page, progress);
      const { painted } = await canvasSignature(page);
      assert(painted > 100, `${viewport.name}: model visible at ${progress} (${painted} px)`);
    }

    await scrollToProgress(page, 0.5);
    const middle = await canvasSignature(page);
    assert(middle.painted > start.painted * 2, `${viewport.name}: the second beat is a close-up (${middle.painted} px against ${start.painted})`);
    assert(middle.edge > 0, `${viewport.name}: the close-up fills the stage`);
    assert.equal(await activeBeat(page), 'Cut down for the web', `${viewport.name}: second beat active in the middle`);
    await page.screenshot({ path: `artifacts/scroll3d/live-${viewport.name}-mid.png` });

    await scrollToProgress(page, 0.98);
    const end = await settledSignature(page);
    assert.notEqual(end.sum, start.sum, `${viewport.name}: the model turns with scroll`);
    assert.equal(end.edge, 0, `${viewport.name}: the final shot keeps the whole katana on the stage (${end.edge} px on the edge)`);
    assert(end.painted > start.painted, `${viewport.name}: the final shot is the largest full view (${end.painted} px against ${start.painted})`);
    assert.equal(await activeBeat(page), 'Drawn live as you scroll', `${viewport.name}: last beat active at the end`);
    await page.screenshot({ path: `artifacts/scroll3d/live-${viewport.name}-end.png` });

    // The sticky stage must stay inside the viewport while pinned.
    const stage = await page.locator('.scroll3d__stage').boundingBox();
    assert(stage.y >= 0 && stage.y + stage.height <= viewport.height + 1, `${viewport.name}: stage fits the viewport`);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${viewport.name}: no sideways scroll`);

    // Scrolling back up retraces the same path: the opening frame returns exactly.
    await scrollToProgress(page, 0);
    const back = await settledSignature(page);
    // Same pose, same frame: software WebGL can differ by a stray pixel, so
    // allow at most 0.1% of the model's pixels to differ.
    let differ = back.mask.length === start.mask.length ? 0 : Infinity;
    for (let i = 0; differ !== Infinity && i < start.mask.length; i++) differ += start.mask[i] !== back.mask[i];
    assert.equal(back.edge, start.edge, `${viewport.name}: scrolling back up returns to the opening shot (edge)`);
    assert(differ <= Math.max(2, start.painted * 0.001), `${viewport.name}: scrolling back up returns to the opening shot (${differ} px differ of ${start.painted})`);
    assert.equal(await activeBeat(page), 'Made with Meshy AI', `${viewport.name}: first beat active again after scrolling back`);

    // The pinned stage must not trap the keyboard: the first link after the
    // section (in About) takes focus and the page brings it into view.
    await scrollToProgress(page, 0.5);
    const link = page.locator('section[aria-labelledby="about-title"] a').first();
    await link.focus();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `artifacts/scroll3d/live-${viewport.name}-after.png` });
    const linkBox = await link.boundingBox();
    assert(
      await link.evaluate((node) => node === document.activeElement),
      `${viewport.name}: the first link after the section takes keyboard focus`
    );
    assert(linkBox.y >= 0 && linkBox.y + linkBox.height <= viewport.height, `${viewport.name}: the focused link is scrolled into view`);
    assert.deepEqual(errors, [], `${viewport.name}: no console errors`);
    await context.close();
  }

  const fallbacks = [
    { name: 'reduced-motion', options: { reducedMotion: 'reduce' }, reason: 'reduced-motion' },
    {
      name: 'no-webgl',
      options: {
        init: () => {
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function getContext(type, ...rest) {
            return /webgl/.test(type) ? null : original.call(this, type, ...rest);
          };
        },
      },
      reason: 'no-webgl',
    },
    {
      name: 'low-power',
      options: {
        init: () => {
          Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 2 });
        },
      },
      reason: 'low-power',
    },
  ];
  for (const fallback of fallbacks) {
    for (const viewport of viewports) {
      const { context, page, errors, sceneRequests } = await open(viewport, fallback.options);
      await reach(page);
      const section = page.locator('[data-scroll3d-state]');
      await section.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      assert.equal(await section.getAttribute('data-scroll3d-state'), 'static', `${fallback.name} ${viewport.name}: static`);
      assert.equal(await section.getAttribute('data-scroll3d-reason'), fallback.reason, `${fallback.name} ${viewport.name}: reason`);
      assert.equal(await page.locator('.scroll3d__canvas').count(), 0, `${fallback.name} ${viewport.name}: no canvas`);
      const poster = page.locator('.scroll3d__poster');
      await poster.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.scroll3d__poster').complete);
      assert(await poster.evaluate((img) => img.naturalWidth > 0), `${fallback.name} ${viewport.name}: poster shown`);
      assert.equal(sceneRequests.length, 0, `${fallback.name} ${viewport.name}: three.js and the model never load`);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${fallback.name} ${viewport.name}: no sideways scroll`);
      if (fallback.name === 'reduced-motion') {
        await page.locator('#scroll3d-title').scrollIntoViewIfNeeded();
        await page.evaluate(() => scrollBy(0, -80));
        await page.waitForTimeout(300);
        await page.screenshot({ path: `artifacts/scroll3d/static-${viewport.name}.png` });
      }
      assert.deepEqual(errors, [], `${fallback.name} ${viewport.name}: no console errors`);
      await context.close();
    }
  }
  console.log('Scroll 3D checks passed: live scene at 3 sizes; static fallback for reduced motion, no WebGL and low power.');
} finally {
  await browser.close();
}
