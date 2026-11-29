import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

// Stills of the 3D featured-work stage (VITE_FEATURED_3D=true) at exact scroll
// positions, for review and for building the demo videos:
//   node scripts/featured3d-capture.mjs <base-url> <out-dir> <size> <positions> [light] [prefix]
//   size       1440x900 | 390x844 | 844x390
//   positions  comma-separated progress values (0..1), or "sweep:<frames>"
//              for a pass through the stage and part of the way back
// Each frame is stepped to its exact pose and captured once it has drawn, so a
// video joined from them shows the motion design, not real-time speed.
const [base = 'http://127.0.0.1:4391', out = 'artifacts/featured3d', size = '1440x900', positions = '0.06', theme = 'dark', prefix = ''] =
  process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const mobile = width < 900;

let stops;
if (positions.startsWith('sweep:')) {
  const frames = Number(positions.split(':')[1]);
  // Lead in from just above the stage, through to the end, then back to the
  // third project.
  const path01 = (t) => (t < 0.8 ? -0.04 + (1.04 * t) / 0.8 : 1 - ((t - 0.8) / 0.2) * 0.42);
  stops = Array.from({ length: frames }, (_, index) => path01(index / (frames - 1)));
} else {
  stops = positions.split(',').map(Number);
}

const args = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu'];
const browser = await chromium.launch({ headless: true, args }).catch(() => chromium.launch({ headless: true, channel: 'chrome', args }));
const context = await browser.newContext({
  viewport: { width, height },
  isMobile: mobile,
  hasTouch: mobile,
  deviceScaleFactor: mobile ? 2 : 1,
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
if (theme === 'light') await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
await page.locator('[data-featured3d-state="live"]').waitFor({ timeout: 60000 });
await fs.mkdir(out, { recursive: true });

const renderer = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
});

let index = 0;
for (const stop of stops) {
  await page.evaluate((p) => {
    const track = document.querySelector('.featured3d');
    const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0;
    const top = track.getBoundingClientRect().top + window.scrollY - nav;
    const travel = track.offsetHeight - (window.innerHeight - nav);
    window.scrollTo(0, Math.round(top + p * travel));
    return new Promise((done) =>
      requestAnimationFrame(() => {
        track.featured3d?.settle(Math.min(1, Math.max(0, p)), Math.min(1, Math.max(0, 1 + p * travel / (window.innerHeight - nav))));
        requestAnimationFrame(() => requestAnimationFrame(done));
      })
    );
  }, stop);
  if (!positions.startsWith('sweep:')) await page.waitForTimeout(450);
  const name = positions.startsWith('sweep:') ? `${prefix}${String(index).padStart(4, '0')}.png` : `${prefix}${size}-${theme}-${stop.toFixed(3)}.png`;
  await page.screenshot({ path: path.join(out, name) });
  index += 1;
}
console.log(JSON.stringify({ size, theme, frames: stops.length, renderer, errors }));
await browser.close();
