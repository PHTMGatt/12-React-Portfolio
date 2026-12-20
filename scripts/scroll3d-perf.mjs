import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { assertPortfolioTarget } from './target-check.mjs';

// Home-page performance snapshot for the scroll-driven 3D prototype: LCP, CLS
// (measured while scrolling the whole page, so the 3D section is reached),
// JavaScript bytes and whether the 3D chunk loaded. Run it against a default
// build and a VITE_SCROLL_3D=true build to compare before and after.
//   node scripts/scroll3d-perf.mjs <base-url> <label> [runs]
const base = process.argv[2] || 'http://127.0.0.1:4174';
const label = process.argv[3] || 'run';
const runs = Number(process.argv[4] || 3);
await assertPortfolioTarget(base);

const viewports = [
  { name: '1440x900', width: 1440, height: 900, cpu: 1 },
  { name: '390x844', width: 390, height: 844, cpu: 4, mobile: true },
  { name: '844x390', width: 844, height: 390, cpu: 4, mobile: true },
];

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const browser = await chromium.launch({ headless: true }).catch(() => chromium.launch({ headless: true, channel: 'chrome' }));
const report = { label, base, runs, at: new Date().toISOString(), viewports: {} };

try {
  for (const viewport of viewports) {
    const samples = [];
    for (let i = 0; i < runs; i += 1) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        isMobile: Boolean(viewport.mobile),
        hasTouch: Boolean(viewport.mobile),
        deviceScaleFactor: viewport.mobile ? 2 : 1,
      });
      await context.addInitScript(() => {
        window.__perf = { lcp: 0, cls: 0 };
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) window.__perf.lcp = entry.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__perf.cls += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: viewport.cpu });
      await page.goto(`${base}/`, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      // A fresh buffered observer reports the latest LCP candidate so far.
      const lcp = await page.evaluate(
        () =>
          new Promise((resolve) => {
            new PerformanceObserver((list) => resolve(list.getEntries().at(-1).startTime)).observe({
              type: 'largest-contentful-paint',
              buffered: true,
            });
            setTimeout(() => resolve(window.__perf.lcp), 2000);
          })
      );
      // Scroll the full page in steps, as a reader would.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= height; y += Math.round(viewport.height * 0.5)) {
        await page.mouse.wheel(0, Math.round(viewport.height * 0.5));
        await page.waitForTimeout(120);
      }
      await page.waitForTimeout(1500);
      const result = await page.evaluate(() => {
        const resources = performance.getEntriesByType('resource');
        const js = resources.filter((r) => r.name.endsWith('.js'));
        const glb = resources.filter((r) => r.name.endsWith('.glb'));
        return {
          cls: window.__perf.cls,
          jsBytes: js.reduce((sum, r) => sum + (r.encodedBodySize || 0), 0),
          glbBytes: glb.reduce((sum, r) => sum + (r.encodedBodySize || 0), 0),
          scene: Boolean(document.querySelector('[data-scroll3d-state="live"]')),
          fallback: Boolean(document.querySelector('[data-scroll3d-state="static"]')),
        };
      });
      samples.push({ lcp, ...result });
      await context.close();
    }
    report.viewports[viewport.name] = {
      lcpMs: Math.round(median(samples.map((s) => s.lcp))),
      cls: Number(median(samples.map((s) => s.cls)).toFixed(4)),
      jsKB: Number((median(samples.map((s) => s.jsBytes)) / 1000).toFixed(1)),
      glbKB: Number((median(samples.map((s) => s.glbBytes)) / 1000).toFixed(1)),
      scene3d: samples.every((s) => s.scene),
      staticFallback: samples.some((s) => s.fallback),
      cpuThrottle: viewport.cpu,
    };
  }
} finally {
  await browser.close();
}

await fs.mkdir('artifacts/scroll3d', { recursive: true });
await fs.writeFile(`artifacts/scroll3d/perf-${label}.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report.viewports, null, 2));
