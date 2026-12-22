// Vendored copy of D:/Code/_tools/browser-cleanup/tracked-browser.mjs (shared browser rule, 2026-12-04).
// Keep in sync with that file; CI has no D: drive, so the repo carries its own copy.
// Added here (2026-12-22, CodeQL): records are private to this user and never overwrite a file, and
// only a browser on this machine is ever contacted.

// Playwright Chromium launches that do not leak. No packages: pass in your own `chromium`.
//
//   import { chromium } from 'playwright';
//   import { launch } from 'file:///D:/Code/_tools/browser-cleanup/tracked-browser.mjs';
//   const browser = await launch(chromium);            // headless unless you pass { headless: false }
//   try { /* ... */ } finally { await browser.close(); }
//
// What it does:
// - Records each browser it launches (owner node PID, browser PID, debugging endpoint, temp profile)
//   in %TEMP%\tracked-browsers\. The record is removed when the browser closes.
// - Closes its browsers on normal exit, SIGINT and SIGTERM.
// - On the first launch of each run, closes the leftovers that earlier runs recorded but could not
//   close because they were hard-killed. Leftovers whose owner node process is still alive are skipped.
// - Closes leftovers only over their recorded debugging endpoint. The endpoint path holds that
//   browser's unique id, so a reused port or PID can never reach someone else's browser.
//   It never kills a leftover by PID and never by program name.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

const STATE = join(tmpdir(), 'tracked-browsers');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const mine = new Map(); // record file -> browser launched by this process
let checked = false;

// A record names a browser on this machine and nothing else.
const isLocalBrowser = (url) => typeof url === 'string' && /^ws:\/\/127\.0\.0\.1:\d{1,5}\/devtools\/browser\/[\w-]+$/.test(url);

// Ask a browser to close over its own debugging endpoint. True if it answered.
function closeOver(endpoint) {
  if (!isLocalBrowser(endpoint)) return Promise.resolve(false);
  return new Promise((done) => {
    let sock;
    const end = (ok) => { clearTimeout(timer); try { sock.close(); } catch { /* gone */ } done(ok); };
    const timer = setTimeout(() => end(false), 5000);
    try { sock = new WebSocket(endpoint); } catch { end(false); return; }
    sock.onopen = () => sock.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
    sock.onmessage = () => end(true);
    sock.onerror = () => end(false);
  });
}

// Only ever delete a Playwright temp profile in the temp folder.
const isTempProfile = (p) => typeof p === 'string' && resolve(dirname(p)) === resolve(tmpdir())
  && basename(p).startsWith('playwright_');

export async function closeLeftovers() {
  let files = [];
  try { files = readdirSync(STATE).filter((f) => f.endsWith('.json')); } catch { return 0; }
  let closed = 0;
  for (const f of files) {
    const file = join(STATE, f);
    let rec;
    try { rec = JSON.parse(readFileSync(file, 'utf8')); } catch { continue; }
    if (alive(rec.owner)) continue; // its run is still going (or the PID was reused): leave it
    const answered = await closeOver(rec.endpoint);
    if (answered) closed++;
    try {
      if (isTempProfile(rec.profile)) rmSync(rec.profile, { recursive: true, force: true, maxRetries: 25, retryDelay: 200 });
      rmSync(file, { force: true });
    } catch {
      console.error(`tracked-browser: browser ${rec.pid} from an earlier run did not close; record kept: ${file}`);
    }
  }
  return closed;
}

function onSignal(code) {
  Promise.allSettled([...mine.values()].map((m) => m.browser.close()))
    .finally(() => process.exit(code));
}

export async function launch(chromium, options = {}) {
  if (chromium?.name?.() !== 'chromium') throw new Error('tracked-browser: pass Playwright\'s chromium');
  if (!checked) {
    checked = true;
    await closeLeftovers();
    process.once('SIGINT', () => onSignal(130));
    process.once('SIGTERM', () => onSignal(143));
    // Last chance on a normal exit: stop our own browsers that are still connected to us. Their PID
    // came from the browser itself and the connection proves it is still that browser.
    process.once('exit', () => {
      for (const m of mine.values()) if (m.browser.isConnected()) try { process.kill(m.pid); } catch { /* gone */ }
    });
  }
  const browser = await chromium.launch({
    headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, ...options,
    args: [...(options.args ?? []), '--remote-debugging-port=0'],
  });
  // Ask the browser itself for its PID and temp profile.
  const cdp = await browser.newBrowserCDPSession();
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const { arguments: argv } = await cdp.send('Browser.getBrowserCommandLine');
  await cdp.detach();
  const pid = processInfo.find((p) => p.type === 'browser')?.id;
  const profile = argv.find((a) => a.startsWith('--user-data-dir='))?.slice('--user-data-dir='.length);
  let lines = [];
  for (let i = 0; i < 50 && lines.length < 2; i++) {
    try { lines = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').trim().split('\n'); } catch { await sleep(100); }
  }
  if (lines.length < 2) { await browser.close(); throw new Error('tracked-browser: no debugging endpoint'); }
  const rec = { owner: process.pid, pid, endpoint: `ws://127.0.0.1:${lines[0].trim()}${lines[1].trim()}`, profile };
  mkdirSync(STATE, { recursive: true, mode: 0o700 });
  const file = join(STATE, `${process.pid}-${pid}.json`);
  writeFileSync(file, JSON.stringify(rec), { mode: 0o600, flag: 'wx' });
  mine.set(file, { browser, pid });
  browser.on('disconnected', () => { mine.delete(file); rmSync(file, { force: true }); });
  return browser;
}
