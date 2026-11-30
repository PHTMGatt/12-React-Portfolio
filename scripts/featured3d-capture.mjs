import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NECK_FORWARD, NECK_SEAT, neckClearance } from '../src/components/Featured3D/featured3d.js';

// Stills and clearance checks for the armour display on the last featured row
// (VITE_FEATURED_3D=true), at exact scroll positions:
//   node scripts/featured3d-capture.mjs <base-url> <out-dir> <size> <positions> [theme] [prefix] [mode]
//   size       1918x950 | 1440x900 | 390x844 | 844x390 | ...
//   positions  comma-separated rowProgress() values for the display (0 =
//              centred under the header, 0.5 = at the bottom edge, negative =
//              moving off the top), each saved as a still; or
//              "sweep:<steps>" to check every step from 1.2 to -1.2 and back
//              without saving stills
//   mode       live (default) | reduced | flat (no wait for the 3D scene)
//   dpr        device pixel ratio (default 2 on phone sizes, 1 otherwise)
// Every position is stepped to its exact pose and checked: no piece may cut
// into the other, leave the canvas, or cover text, a link or another row, and
// the page may not scroll sideways. Exits 1 if any check fails.
// Stepped frames show the design, not real-time smoothness.
const [base = 'http://127.0.0.1:4442', out = 'artifacts/featured3d', size = '1440x900', positions = '0', theme = 'dark', prefix = '', mode = 'live', dpr = ''] =
  process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const mobile = width < 900;
const sweep = positions.startsWith('sweep:');

const args = ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ headless: true, args }).catch(() => chromium.launch({ headless: true, channel: 'chrome', args }));
const context = await browser.newContext({
  viewport: { width, height },
  isMobile: mobile,
  hasTouch: mobile,
  deviceScaleFactor: Number(dpr) || (mobile ? 2 : 1),
  reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
});
if (theme === 'light') await context.addInitScript(() => localStorage.setItem('theme', 'light'));
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
await page.goto(`${base}/`);
await page.locator('h1').first().waitFor();
// Set through the style object: the built site's CSP blocks injected <style>.
await page.evaluate(() => {
  document.documentElement.style.scrollBehavior = 'auto';
});

const stage = page.locator('.featured3d-stage');
const goTo = (progress) =>
  page.evaluate((p) => {
    const stageElement = document.querySelector('.featured3d-stage');
    const rect = stageElement.querySelector('.featured-study__media').getBoundingClientRect();
    // The display's own centre once it is live; the image's until then.
    const centre = (stageElement.featured3d?.boxes()?.centre ?? rect.top + rect.height / 2) + window.scrollY;
    const header = 72;
    window.scrollTo(0, Math.round(centre - header - (window.innerHeight - header) * (0.5 + p)));
  }, progress);

if (mode === 'live') {
  // Bring the row near so the scene loads, then wait for its first frame.
  await goTo(0.9);
  await page.waitForFunction(() => document.querySelector('.featured3d-root')?.dataset.featured3dState === 'live', null, { timeout: 60000 });
  // The image fades out as the display fades in.
  await page.waitForTimeout(700);
}

const renderer = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
});

// One position: settle the pose, then measure.
const measure = async (progress) => {
  await goTo(progress);
  // The row slides a few pixels as it enters the screen (the site's own
  // scroll reveal), and the display rides with it. Aim again from where the
  // display is now, so the same position always gives the same picture.
  await page.evaluate(() => document.querySelector('.featured3d-stage')?.featured3d?.settle());
  await goTo(progress);
  return page.evaluate(async () => {
    const stageElement = document.querySelector('.featured3d-stage');
    stageElement.featured3d?.settle();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const boxes = stageElement.featured3d?.boxes() || null;
    const rect = (element) => {
      const r = element.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    // Everything a piece must stay clear of: this row's text, and every other
    // row, heading and link in the section.
    const section = stageElement.closest('section');
    const keepClear = [
      ...stageElement.querySelectorAll('.featured-study__content'),
      ...section.querySelectorAll('.featured3d-root > .featured-study, .section-header, .home__more a'),
    ].map(rect);
    return {
      boxes,
      keepClear,
      scrollY: window.scrollY,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
};

const problems = [];
const check = (progress, { boxes, keepClear, sideways }) => {
  const at = `p=${progress.toFixed(3)}`;
  if (sideways > 0) problems.push(`${at}: page scrolls sideways by ${sideways}px`);
  if (!boxes) return;
  const { helmet, cuirass, canvas, pose } = boxes;
  if (helmet.bottom > cuirass.top + 0.5 && Math.min(helmet.right, cuirass.right) > Math.max(helmet.left, cuirass.left)) {
    // Seated, the helmet's knot hangs a little below the top of the collar,
    // inside its opening (NECK_SEAT in featured3d.js). The boxes may overlap
    // only while the helmet is exactly in its seated line over the chest
    // piece (same way round, NECK_FORWARD in front of its centre) and no
    // lower than seated; anywhere else they must not meet.
    const overlap = helmet.bottom - cuirass.top;
    const near = (a, b) => Math.abs(a - b) < 1e-6;
    const inLine =
      near(pose.helmet.yaw, pose.cuirass.yaw) &&
      near(pose.helmet.x - pose.cuirass.x, Math.sin(pose.cuirass.yaw) * NECK_FORWARD) &&
      near(pose.helmet.z - pose.cuirass.z, Math.cos(pose.cuirass.yaw) * NECK_FORWARD);
    if (!inLine || neckClearance(pose) < -NECK_SEAT - 1e-6) problems.push(`${at}: helmet and chest piece boxes overlap by ${overlap.toFixed(1)}px`);
  }
  for (const [name, piece] of [
    ['helmet', helmet],
    ['cuirass', cuirass],
  ]) {
    if (piece.left < canvas.left - 0.5 || piece.right > canvas.right + 0.5 || piece.top < canvas.top - 0.5 || piece.bottom > canvas.bottom + 0.5)
      problems.push(`${at}: ${name} leaves the canvas`);
    for (const clear of keepClear) {
      if (piece.left < clear.right && piece.right > clear.left && piece.top < clear.bottom && piece.bottom > clear.top)
        problems.push(`${at}: ${name} is over text or another row`);
    }
  }
};

await fs.mkdir(out, { recursive: true });
const report = { size, theme, mode, renderer, state: null, positions: [] };
if (sweep) {
  const steps = Number(positions.split(':')[1]) || 60;
  const down = Array.from({ length: steps + 1 }, (_, index) => 1.2 - (2.4 * index) / steps);
  for (const progress of [...down, ...down.slice().reverse()]) check(progress, await measure(progress));
  report.positions = [`sweep of ${steps * 2 + 2} positions`];
} else {
  // A position listed a second time is the page scrolled back to it: its
  // still is saved as "...-back.png", to compare with the first.
  const seen = new Set();
  for (const value of positions.split(',')) {
    const progress = Number(value);
    const measured = await measure(progress);
    check(progress, measured);
    const name = `${prefix}${size}-${theme}-p${value}${seen.has(value) ? '-back' : ''}.png`;
    seen.add(value);
    await page.screenshot({ path: path.join(out, name) });
    report.positions.push({ progress, file: name, boxes: measured.boxes });
  }
}
report.state = await page.evaluate(() => {
  const root = document.querySelector('.featured3d-root');
  return `${root?.dataset.featured3dState} (${root?.dataset.featured3dReason})`;
});
report.stageCount = await stage.count();
report.errors = errors;
report.problems = problems;
console.log(JSON.stringify(report, (key, value) => (typeof value === 'number' ? Math.round(value * 10) / 10 : value)));
await browser.close();
if (errors.length || problems.length) process.exit(1);
