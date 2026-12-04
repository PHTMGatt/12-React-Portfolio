// The one way this repo starts a test browser (shared browser rule, 2026-12-04):
// always headless, recorded by tracked-browser.mjs, and closed even when a run is killed.
// The first launch of each run also closes browsers that earlier killed runs left behind.
import { chromium } from 'playwright';
import { launch } from './tracked-browser.mjs';

// Playwright's bundled Chromium (CI); falls back to an installed Google Chrome locally.
export async function launchBrowser(options = {}) {
  const opts = { ...options, headless: true };
  try {
    return await launch(chromium, opts);
  } catch {
    return launch(chromium, { ...opts, channel: 'chrome' });
  }
}
