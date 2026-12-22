import { launchBrowser } from './lib/launch-browser.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { assertPortfolioTarget } from './target-check.mjs';

// Runs axe-core (WCAG 2.2 A and AA, plus best practices) on every kind of page,
// in both themes, on a desktop, a phone and a phone on its side. Any violation
// fails.
//   node scripts/accessibility-browser-check.mjs http://127.0.0.1:4174
// Automated rules find only some problems; the keyboard checks are in
// browser-smoke.mjs and scroll3d-browser-check.mjs.
const base = process.argv[2] || process.env.SMOKE_BASE_URL || 'http://127.0.0.1:4174';
await assertPortfolioTarget(base);
const axeSource = await fs.readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
];
const routes = [
  '/',
  '/work',
  '/work/zombies-hub-2',
  '/work/fairway-finder',
  '/work/daily-bytes',
  '/work/clash-automation',
  '/work/3d-modding-showcase',
  '/resume',
  '/contact',
  '/does-not-exist',
];

const browser = await launchBrowser();
const problems = [];
let pages = 0;
try {
  for (const viewport of viewports) {
    for (const theme of ['dark', 'light']) {
      // Reduced motion, so nothing is measured half faded in.
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      await context.addInitScript((value) => {
        if (location.protocol !== 'about:') localStorage.setItem('theme', value);
      }, theme);
      await context.route('https://the-one-api.dev/**', (route) =>
        route.fulfill({
          status: 200,
          headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization' },
          json: { docs: [{ dialog: 'Test quote' }] },
        })
      );
      const page = await context.newPage();
      const crashes = [];
      page.on('pageerror', (error) => crashes.push(error.message));
      for (const route of routes) {
        await page.goto(`${base}${route}`);
        await page.locator('h1').first().waitFor();
        await page.locator('footer').first().waitFor();
        // A page that crashed shows an error screen, which has a heading too.
        if (crashes.length) throw new Error(`${route} crashed: ${crashes[0]}`);
        // The archive of old guides is closed until asked for.
        await page.locator('details').evaluateAll((nodes) => nodes.forEach((node) => { node.open = true; }));
        await page.waitForTimeout(150);
        await page.evaluate(axeSource);
        const violations = await page.evaluate(async () => {
          const found = await window.axe.run(document, {
            runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
          });
          return found.violations.map(({ id, help, nodes }) => ({
            id,
            help,
            nodes: nodes.slice(0, 3).map((node) => `${node.target.join(' ')}: ${(node.failureSummary || '').split('\n')[1]?.trim() ?? ''}`),
            count: nodes.length,
          }));
        });
        pages += 1;
        for (const violation of violations) {
          problems.push(`${route} ${viewport.width}x${viewport.height} ${theme}: ${violation.id} (${violation.count}) ${violation.help}\n    ${violation.nodes.join('\n    ')}`);
        }
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
assert.equal(problems.length, 0, `accessibility problems:\n${problems.join('\n')}`);
console.log(`Accessibility checks passed: no axe violations on ${pages} page views (${routes.length} pages, 2 themes, ${viewports.length} sizes).`);
