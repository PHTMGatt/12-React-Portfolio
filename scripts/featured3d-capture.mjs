import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

// Stills of the 3D featured-work rows (VITE_FEATURED_3D=true) at exact scroll
// positions, for review and for building the demo videos:
//   node scripts/featured3d-capture.mjs <base-url> <out-dir> <size> <positions> [theme] [prefix] [mode]
//   size       1440x900 | 390x844 | 844x390 | ...
//   positions  comma-separated "row:offset" pairs: the row's image centred on
//              the screen, moved down by `offset` screen heights (0.3 = still
//              arriving, -0.3 = leaving); or "sweep:<frames>" for a pass down
//              through every row and part of the way back
//   mode       live (default) | reduced | flat (no wait for the 3D scene)
// Each frame is stepped to its exact pose and captured once it has drawn, so a
// video joined from them shows the motion design, not real-time speed.
const [base = 'http://127.0.0.1:4391', out = 'artifacts/featured3d', size = '1440x900', positions = '0:0', theme = 'dark', prefix = '', mode = 'live'] =
  process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const mobile = width < 900;
const sweep = positions.startsWith('sweep:');

const args = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu'];
const browser = await chromium.launch({ headless: true, args }).catch(() => chromium.launch({ headless: true, channel: 'chrome', args }));
const context = await browser.newContext({
  viewport: { width, height },
  isMobile: mobile,
  hasTouch: mobile,
  deviceScaleFactor: mobile ? 2 : 1,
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
await page.evaluate(() => document.documentElement.style.setProperty('scroll-behavior', 'auto', 'important'));
await page.locator('.featured-study').first().scrollIntoViewIfNeeded();
if (mode === 'live') await page.locator('[data-featured3d-state="live"]').waitFor({ timeout: 60000 });
else await page.waitForTimeout(1500);
await fs.mkdir(out, { recursive: true });

const renderer = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
});

// The page offset that puts each row's image at the centre of the screen.
const centres = await page.evaluate(() =>
  [...document.querySelectorAll('.featured-study__media')].map((media) => {
    const rect = media.getBoundingClientRect();
    return rect.top + rect.height / 2 + window.scrollY - window.innerHeight / 2;
  })
);

let stops;
if (sweep) {
  const frames = Number(positions.split(':')[1]);
  const from = centres[0] - height * 0.75;
  const to = centres[centres.length - 1] + height * 0.5;
  const back = centres[centres.length - 1] - height * 0.25;
  // Down through every row, then part of the way back up.
  stops = Array.from({ length: frames }, (_, index) => {
    const t = index / (frames - 1);
    return { top: t < 0.84 ? from + ((to - from) * t) / 0.84 : to + ((back - to) * (t - 0.84)) / 0.16 };
  });
} else {
  stops = positions.split(',').map((pair) => {
    const [row, offset] = pair.split(':').map(Number);
    return { top: centres[row] - offset * height, name: `r${row + 1}_${offset}` };
  });
}

let index = 0;
for (const stop of stops) {
  await page.evaluate((top) => {
    window.scrollTo(0, Math.round(top));
    return new Promise((done) =>
      requestAnimationFrame(() => {
        document.querySelector('.featured3d-root')?.featured3d?.settle();
        requestAnimationFrame(() => requestAnimationFrame(done));
      })
    );
  }, stop.top);
  if (!sweep) await page.waitForTimeout(350);
  const name = sweep ? `${prefix}${String(index).padStart(4, '0')}.png` : `${prefix}${size}-${theme}-${stop.name}.png`;
  await page.screenshot({ path: path.join(out, name) });
  index += 1;
}
console.log(JSON.stringify({ size, theme, mode, frames: stops.length, renderer, errors }));
await browser.close();
