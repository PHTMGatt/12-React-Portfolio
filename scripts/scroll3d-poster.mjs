import { chromium } from 'playwright';
import sharp from 'sharp';
import { assertPortfolioTarget } from './target-check.mjs';

// Renders the still image for the scroll-driven 3D section from the live scene,
// so the static fallback and the first 3D frame match exactly.
//   VITE_SCROLL_3D=true npx vite build --outDir dist-3d
//   npx vite preview --outDir dist-3d --port 4175
//   node scripts/scroll3d-poster.mjs http://127.0.0.1:4175
const base = process.argv[2] || 'http://127.0.0.1:4175';
const out = new URL('../src/assets/3d/ivory-katana-poster.webp', import.meta.url);
await assertPortfolioTarget(base);

const browser = await chromium.launch({ headless: true }).catch(() => chromium.launch({ headless: true, channel: 'chrome' }));
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, bypassCSP: true });
  await page.goto(`${base}/`);
  await page.locator('.home__more').scrollIntoViewIfNeeded();
  await page.locator('.scroll3d__track').waitFor({ state: 'attached' });
  await page.evaluate(() => {
    const track = document.querySelector('.scroll3d__track');
    const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0;
    scrollTo(0, track.getBoundingClientRect().top + scrollY - nav);
  });
  await page.locator('.scroll3d__stage.is-ready').waitFor({ timeout: 20000 });
  // Clear every background and hide the old poster, so only the model is
  // captured (bypassCSP above lets this one-off style tag in).
  await page.addStyleTag({
    content:
      '*, *::before, *::after { background: transparent !important; } .scroll3d__poster, .scroll3d__rail, figcaption { visibility: hidden !important; }',
  });
  await page.waitForTimeout(800);
  const png = await page.locator('.scroll3d__canvas').screenshot({ omitBackground: true });
  // Keep the stage's own shape. The <img> in Scroll3DSection.jsx carries these
  // dimensions; scripts/scroll3d.test.mjs fails if the two drift apart.
  const info = await sharp(png).resize({ width: 960 }).webp({ quality: 82, alphaQuality: 90 }).toFile(out.pathname.replace(/^\/([A-Z]:)/, '$1'));
  console.log(`Poster written: ${info.width}x${info.height}, ${(info.size / 1000).toFixed(1)} kB`);
} finally {
  await browser.close();
}
