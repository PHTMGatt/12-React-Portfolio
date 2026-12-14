import test from 'node:test';
import assert from 'node:assert/strict';
import { isLoadFailure, reloadForNewVersion } from '../src/utils/newVersion.js';

test('knows a missing page file in every browser, and nothing else', () => {
  for (const message of [
    'Failed to fetch dynamically imported module: https://site/assets/Work-1.js',
    'error loading dynamically imported module: https://site/assets/Work-1.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/Work-1.css',
  ]) assert.equal(isLoadFailure(new Error(message)), true);
  assert.equal(isLoadFailure(new TypeError('x is not a function')), false);
  assert.equal(isLoadFailure(undefined), false);
});

const fakeWindow = (extra = {}) => {
  const stored = new Map();
  const win = {
    reloads: 0,
    navigator: { onLine: true },
    sessionStorage: { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) },
    location: { reload: () => { win.reloads += 1; } },
  };
  return Object.defineProperties(win, Object.getOwnPropertyDescriptors(extra));
};

test('reloads once, then not again within a minute', () => {
  const win = fakeWindow();
  assert.equal(reloadForNewVersion(win, 1_000_000), true);
  assert.equal(reloadForNewVersion(win, 1_030_000), false);
  assert.equal(reloadForNewVersion(win, 1_061_000), true);
  assert.equal(win.reloads, 2);
});

test('stays put when offline or when storage is blocked', () => {
  const offline = fakeWindow({ navigator: { onLine: false } });
  assert.equal(reloadForNewVersion(offline), false);
  const blocked = fakeWindow({ get sessionStorage() { throw new Error('blocked'); } });
  assert.equal(reloadForNewVersion(blocked), false);
  assert.equal(offline.reloads + blocked.reloads, 0);
});
