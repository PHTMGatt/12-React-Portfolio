import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = process.argv[2] ?? fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(pathToFileURL(path.join(repo, 'package.json')));
const { transformSync } = require('esbuild');
const source = readFileSync(path.join(repo, 'src/components/ProjectImage/ProjectImage.jsx'), 'utf8');
const transformed = transformSync(source, { loader: 'jsx', jsx: 'automatic', format: 'cjs' }).code;
const image = { src: '/assets/default.webp', srcSet: '/assets/mobile.webp 480w', width: 1280, height: 720 };

function fixture() {
  let state = null;
  const output = { exports: {} };
  new Function('module', 'exports', 'require', transformed)(output, output.exports, (name) => {
    if (name === 'react') return { useState: () => [state, (next) => { state = next; }] };
    return require(name);
  });
  return (artwork = image) => output.exports.default({
    image: artwork, alt: 'The actual showcase', title: 'Showcase', sizes: '100vw', eager: true,
  });
}

const failure = (current, fallback = image.src) => ({
  currentTarget: {
    currentSrc: new URL(current, 'https://preview.test').href,
    src: new URL(fallback, 'https://preview.test').href,
  },
});

test('a broken responsive candidate retries the existing default once', () => {
  const render = fixture();
  render().props.onError(failure('/assets/mobile.webp'));
  const retry = render();
  assert.equal(retry.type, 'img');
  assert.equal(retry.props.src, image.src);
  assert.equal(retry.props.srcSet, undefined);
  assert.equal(retry.props.sizes, undefined);
  assert.equal(retry.props.alt, 'The actual showcase');
  retry.props.onError(failure(image.src));
  assert.equal(render().type, 'div');
  assert.equal(render({ ...image, src: '/assets/next.webp' }).type, 'img');
});

test('a broken default goes directly to the existing fallback', () => {
  const render = fixture();
  render().props.onError(failure(image.src));
  assert.equal(render().type, 'div');
});
