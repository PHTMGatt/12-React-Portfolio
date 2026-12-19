import { launchBrowser } from './lib/launch-browser.mjs';
import { assertPortfolioTarget } from './target-check.mjs';

// Compares home-page LCP between builds, without scrolling. Every run visits
// each build once and the order rotates, so machine load hits all of them
// alike. Measuring one build after another gave false differences.
//   node scripts/scroll3d-lcp.mjs <width> <height> <cpu-slowdown> name=url name=url ...
const arms = Object.fromEntries(process.argv.slice(5).map((arg) => arg.split(/=(.*)/s).slice(0, 2)));
for (const url of Object.values(arms)) await assertPortfolioTarget(url);
const names = Object.keys(arms);
const N = 12;
const out = Object.fromEntries(names.map((n) => [n, []]));
const browser = await launchBrowser();
try {
  for (const name of names) {
    const html = await (await fetch(arms[name])).text();
    console.log(name, html.match(/assets\/index-[\w-]+\.js/)?.[0]);
  }
  for (let i = 0; i < N; i += 1) {
    // Rotate the order so no arm always goes first.
    for (let k = 0; k < names.length; k += 1) {
      const name = names[(i + k) % names.length];
      const context = await browser.newContext({ viewport: { width: Number(process.argv[2]), height: Number(process.argv[3]) }, ...(process.argv[4] === '4' ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.argv[4]) });
      await page.goto(arms[name], { waitUntil: 'load' });
      await page.waitForTimeout(2500);
      out[name].push(
        await page.evaluate(
          () =>
            new Promise((resolve) => {
              const done = (entry) =>
                resolve({
                  lcp: entry ? Math.round(entry.startTime) : null,
                  el: entry?.element ? `${entry.element.tagName}.${entry.element.className}` : 'none',
                  js: performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.js')).map((r) => r.name.split('/').pop().replace(/-[\w-]{8}\.js$/, '')),
                  section: document.querySelectorAll('[data-scroll3d-state]').length,
                });
              new PerformanceObserver((list) => done(list.getEntries().at(-1))).observe({ type: 'largest-contentful-paint', buffered: true });
              setTimeout(() => done(null), 1500);
            })
        )
      );
      await context.close();
    }
  }
} finally {
  await browser.close();
}
for (const name of names) {
  const v = out[name].map((r) => r.lcp).filter((x) => x !== null).sort((a, b) => a - b);
  const els = [...new Set(out[name].map((r) => r.el))];
  console.log(`${name}: n=${v.length} median=${v[Math.floor(v.length / 2)]} min=${v[0]} max=${v.at(-1)} all=${v.join(',')}`);
  console.log(`  LCP element: ${els.join(' | ')}; section mounted at load: ${Math.max(...out[name].map((r) => r.section))}`);
  console.log(`  JS at load: ${[...new Set(out[name].flatMap((r) => r.js))].join(', ')}`);
}
