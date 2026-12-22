import { launchBrowser } from './lib/launch-browser.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { assertPortfolioTarget } from './target-check.mjs';

// Checks the home page's scroll-driven 3D against a production build:
//   node scripts/scroll3d-browser-check.mjs http://127.0.0.1:4174
// - capable browser: nothing 3D loads at the top of the page; the katana is
//   drawn behind the featured rows and follows the scroll; the armour row is
//   live when its models are in the build and shows its picture when they are
//   not; the page never moves on its own; keyboard focus gets past the rows;
//   no console errors, no sideways scroll
// - ?slash: every picture is on the screen before, during and after its cut
// - reduced motion, no WebGL, low-power device: pictures only, nothing 3D loads
// Screenshots go to artifacts/scroll3d/.
const base = process.argv[2] || process.env.SCROLL3D_BASE_URL || 'http://127.0.0.1:4174';
await assertPortfolioTarget(base);

const viewports = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '390x844', width: 390, height: 844, mobile: true },
  { name: '844x390', width: 844, height: 390, mobile: true },
];

// CI has no GPU: allow Chromium's software WebGL renderer.
const args = ['--enable-unsafe-swiftshader'];
const browser = await launchBrowser({ args });

const open = async (viewport, { path = '/', reducedMotion = 'no-preference', init } = {}) => {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    isMobile: Boolean(viewport.mobile),
    hasTouch: Boolean(viewport.mobile),
    deviceScaleFactor: viewport.mobile ? 2 : 1,
    reducedMotion,
  });
  // The capable path must not depend on how many cores the test machine has.
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 8, configurable: true });
    Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 8, configurable: true });
  });
  // Anything shown in the armour's space before the armour itself is noted, at
  // every change of the page and not only when a test looks.
  await context.addInitScript(() => {
    window.shownTooEarly = [];
    new MutationObserver(() => {
      const stage = document.querySelector('.armour-stage');
      const reason = stage?.dataset.armourReason;
      if (reason !== 'deciding' && reason !== 'capable') return;
      const shown = stage.querySelector('.featured-study__media').firstElementChild;
      if (shown) window.shownTooEarly.push(`${reason}: ${shown.outerHTML.slice(0, 120)}`);
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-armour-reason', 'data-armour-state'] });
  });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  const sceneRequests = [];
  // The armour row's old picture, asked for by the home page (its own case
  // study does show it).
  const oldPicture = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (/backdropScene|armourScene|\.glb/.test(request.url())) sceneRequests.push(request.url());
    if (/3D(%20| )Modding/.test(request.url()) && new URL(page.url()).pathname === '/') oldPicture.push(request.url());
  });
  await page.goto(`${base}${path}`);
  await page.locator('h1').first().waitFor();
  return { context, page, errors, sceneRequests, oldPicture };
};

const rows = '.featured-study__media';
const noSidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

// Put a row's picture at a place on the screen: 0 centred, 0.5 half a screen
// below the centre. Instant, because the site scrolls smoothly by default.
const placeRow = (page, index, offset = 0) =>
  page.evaluate(
    ([selector, i, off]) => {
      const box = document.querySelectorAll(selector)[i].getBoundingClientRect();
      window.scrollBy({ top: box.top + box.height / 2 - innerHeight / 2 - off * innerHeight, behavior: 'instant' });
    },
    [rows, index, offset]
  );

// How much detail a picture shows on the screen; an empty box is close to 0.
const detail = async (locator) => {
  const { channels } = await sharp(await locator.screenshot()).stats();
  return Math.max(...channels.map((channel) => channel.stdev));
};

const waitForPicture = (page, index) =>
  page.waitForFunction(
    ([selector, i]) => {
      const img = document.querySelectorAll(selector)[i].querySelector('img');
      return img?.complete && img.naturalWidth > 0;
    },
    [rows, index],
    { timeout: 10000 }
  );

try {
  await fs.mkdir('artifacts/scroll3d', { recursive: true });

  let armour = '';
  for (const viewport of viewports) {
    const { context, page, errors, sceneRequests, oldPicture } = await open(viewport);
    await page.waitForTimeout(1200);
    assert.deepEqual(sceneRequests, [], `${viewport.name}: nothing 3D loads at the top of the page`);

    // The katana, drawn behind the rows.
    await placeRow(page, 1);
    await page.locator('.katana-backdrop--shown').waitFor({ state: 'attached', timeout: 30000 });
    assert(sceneRequests.some((url) => url.endsWith('.glb')), `${viewport.name}: the katana loaded near the rows`);
    await page.waitForFunction(() => Number(document.querySelector('.katana-backdrop__canvas').style.opacity) > 0.05, null, { timeout: 10000 });
    const strength = await page.locator('.katana-backdrop__canvas').evaluate((node) => Number(node.style.opacity));
    assert(strength <= 0.2, `${viewport.name}: the katana stays faint (${strength})`);
    const pose = () => page.evaluate(() => ({ ...document.querySelector('.katana-backdrop').katanaPose }));
    await page.waitForTimeout(1500);
    const first = await pose();
    await page.screenshot({ path: `artifacts/scroll3d/katana-${viewport.name}.png` });
    await placeRow(page, 2);
    await page.waitForTimeout(1500);
    const second = await pose();
    assert(second.y < first.y, `${viewport.name}: the katana falls as the page scrolls down`);

    // The page is only ever moved by the reader.
    const before = await page.evaluate(() => scrollY);
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => scrollY), before, `${viewport.name}: the page does not move on its own`);

    // The armour row, live or with its picture.
    const stage = page.locator('.armour-stage');
    await placeRow(page, 3, 1);
    await page.waitForFunction(() => document.querySelector('.armour-stage').dataset.armourReason !== 'deciding', null, { timeout: 10000 });
    const reason = await stage.getAttribute('data-armour-reason');
    if (reason === 'capable') {
      await page.locator('.armour-stage[data-armour-state="live"]').waitFor({ timeout: 45000 });
      await placeRow(page, 3);
      await page.waitForTimeout(2000);
      armour = 'live';
      // Away and back again: the armour is loaded afresh each time.
      await stage.locator('a.btn-primary').click();
      await page.waitForURL(/\/work\//);
      await page.goBack();
      await page.locator('.armour-stage').waitFor({ state: 'attached' });
      await placeRow(page, 3);
      await page.locator('.armour-stage[data-armour-state="live"]').waitFor({ timeout: 45000 });
      await page.waitForTimeout(2000);
      assert.deepEqual(oldPicture, [], `${viewport.name}: the old picture is never fetched for the armour's space`);
    } else {
      assert.equal(reason, 'no-model', `${viewport.name}: a capable browser only misses the armour when its models are not in the build`);
      assert.equal(await page.locator('.armour-stage__canvas').count(), 0, `${viewport.name}: no canvas without the models`);
      await placeRow(page, 3);
      await waitForPicture(page, 3);
      await page.waitForTimeout(700);
      armour = 'its picture (models not in this build)';
    }
    assert.deepEqual(await page.evaluate(() => window.shownTooEarly), [], `${viewport.name}: nothing is shown in the armour's space before the armour`);
    assert((await detail(page.locator(rows).nth(3))) > 5, `${viewport.name}: the armour row is not an empty box`);
    await page.screenshot({ path: `artifacts/scroll3d/armour-${viewport.name}.png` });

    assert(await noSidewaysScroll(page), `${viewport.name}: no sideways scroll`);

    // Nothing here may trap the keyboard or cover what has focus.
    const link = stage.locator('a.btn-primary');
    await link.focus();
    // The site scrolls smoothly to what has focus: measure once it has stopped.
    await page.evaluate(async () => {
      for (let still = 0, last = scrollY, tries = 0; still < 5 && tries < 100; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        still = scrollY === last ? still + 1 : 0;
        last = scrollY;
      }
    });
    const box = await link.boundingBox();
    assert(await link.evaluate((node) => node === document.activeElement), `${viewport.name}: the armour row's link takes focus`);
    assert(box.y >= 0 && box.y + box.height <= viewport.height, `${viewport.name}: the focused link is on the screen (${JSON.stringify(box)})`);
    assert(
      await link.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        return node.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
      }),
      `${viewport.name}: nothing covers the focused link`
    );
    assert.deepEqual(errors, [], `${viewport.name}: no console errors`);
    await context.close();
  }

  // ?slash: a picture must never be an empty box, whatever the scroll does.
  for (const viewport of viewports) {
    const { context, page, errors } = await open(viewport, { path: '/?slash' });
    for (let row = 0; row < 3; row += 1) {
      await placeRow(page, row, 0.5);
      await waitForPicture(page, row);
      await page.locator('.katana-backdrop--shown').waitFor({ state: 'attached', timeout: 30000 });
      await page.waitForFunction((i) => document.querySelectorAll('.featured-study__media')[i].classList.contains('slash-ready'), row, { timeout: 10000 });
      let widest = 0;
      for (const offset of [0.4, 0.2, 0.1, 0, -0.1, -0.2, -0.35]) {
        await placeRow(page, row, offset);
        await page.waitForTimeout(120);
        const media = page.locator(rows).nth(row);
        widest = Math.max(widest, Number(await media.evaluate((node) => node.style.getPropertyValue('--slash-split'))));
        assert((await detail(media)) > 5, `slash ${viewport.name}: picture ${row + 1} is not empty at ${offset}`);
        if (offset === 0) await page.screenshot({ path: `artifacts/scroll3d/slash-${viewport.name}-${row + 1}.png` });
      }
      assert(widest > 0.3, `slash ${viewport.name}: picture ${row + 1} parts along the cut (${widest})`);
    }
    assert(await noSidewaysScroll(page), `slash ${viewport.name}: no sideways scroll`);
    assert.deepEqual(errors, [], `slash ${viewport.name}: no console errors`);
    await context.close();
  }

  const fallbacks = [
    { reason: 'reduced-motion', options: { reducedMotion: 'reduce' } },
    {
      reason: 'no-webgl',
      options: {
        init: () => {
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function getContext(type, ...rest) {
            return /webgl/.test(type) ? null : original.call(this, type, ...rest);
          };
        },
      },
    },
    {
      reason: 'low-power',
      options: {
        init: () => {
          Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 2 });
        },
      },
    },
  ];
  for (const { reason, options } of fallbacks) {
    for (const viewport of viewports) {
      const name = `${reason} ${viewport.name}`;
      // ?slash too: the prototype must respect the same settings.
      const { context, page, errors, sceneRequests } = await open(viewport, { ...options, path: '/?slash' });
      for (let row = 0; row < 4; row += 1) {
        await placeRow(page, row);
        await waitForPicture(page, row);
        await page.waitForTimeout(250);
        assert((await detail(page.locator(rows).nth(row))) > 5, `${name}: picture ${row + 1} is shown`);
      }
      assert.equal(await page.locator('.katana-backdrop, .armour-stage__canvas, .slash-ready').count(), 0, `${name}: no canvas and no cuts`);
      assert.equal(await page.locator('.armour-stage').getAttribute('data-armour-state'), 'flat', `${name}: the armour row keeps its picture`);
      const why = await page.locator('.armour-stage').getAttribute('data-armour-reason');
      assert([reason, 'no-model'].includes(why), `${name}: reason is ${why}`);
      assert.deepEqual(sceneRequests, [], `${name}: three.js and the models never load`);
      assert(await noSidewaysScroll(page), `${name}: no sideways scroll`);
      assert.deepEqual(errors, [], `${name}: no console errors`);
      await context.close();
    }
  }
  console.log(`Scroll 3D checks passed at 3 sizes: katana live, armour row shows ${armour}, slash pictures never empty; pictures only for reduced motion, no WebGL and low power.`);
} finally {
  await browser.close();
}
