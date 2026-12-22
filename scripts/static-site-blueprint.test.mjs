import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pageMetadata } from '../src/data/pageMetadata.js';
import { immutableAssets } from './asset-cache-plugin.mjs';
import { securityHeaders, renderOnlyHeaders } from './security-headers.mjs';

// deploy/render-static-site.yaml is a second way to host the same build, so it
// must keep sending what the preview server sends (scripts/asset-cache-plugin.mjs).
const blueprint = (await readFile('deploy/render-static-site.yaml', 'utf8')).replace(/\r\n/g, '\n');

const headers = [...blueprint.matchAll(/- path: (\S+)\n\s+name: (\S+)\n\s+value: (.+)/g)]
  .map(([, path, name, value]) => ({ path, name, value: value.replace(/^"(.*)"$/, '$1') }));

test('the static-site blueprint sends every live security header, unchanged', () => {
  const sitewide = Object.fromEntries(headers.filter((h) => h.path === '/*').map((h) => [h.name, h.value]));
  assert.deepEqual(sitewide, { ...securityHeaders, ...renderOnlyHeaders });
});

test('the static-site blueprint caches fingerprinted files for a year', () => {
  assert.deepEqual(headers.filter((h) => h.path === '/assets/*'), [{ path: '/assets/*', name: 'Cache-Control', value: immutableAssets }]);
});

test('the static-site blueprint serves every prerendered page and nothing else', () => {
  const rewrites = [...blueprint.matchAll(/- type: rewrite\n\s+source: (\S+)\n\s+destination: (\S+)/g)].map(([, source, destination]) => [source, destination]);
  const pages = Object.keys(pageMetadata).filter((route) => route !== '/').map((route) => [route, `${route}.html`]);
  assert.deepEqual(rewrites.sort(), pages.sort(), 'a catch-all would answer 200 for pages that do not exist');
});
