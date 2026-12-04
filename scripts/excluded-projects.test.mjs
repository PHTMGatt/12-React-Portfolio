import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

// Owner rule: PC Build Tracker never appears in the Portfolio (no card, link, image or mention).
const excluded = /pc[\s_-]*build|pcbt|pc-build-tracker/i;

async function* files(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'generated') continue; // rebuilt from src/assets/photos on every build
      yield* files(full);
    } else {
      yield full;
    }
  }
}

test('PC Build Tracker is not in the site source, assets or public files', async () => {
  const hits = [];
  for (const root of ['src', 'public']) {
    for await (const file of files(root)) {
      if (excluded.test(path.basename(file))) hits.push(`${file} (file name)`);
      if (/\.(jsx?|tsx?|css|html|json|md|txt|xml|svg)$/i.test(file) && excluded.test(await fs.readFile(file, 'utf8'))) {
        hits.push(file);
      }
    }
  }
  const index = await fs.readFile('index.html', 'utf8');
  if (excluded.test(index)) hits.push('index.html');
  assert.deepEqual(hits, [], `PC Build Tracker must not appear in the Portfolio: ${hits.join(', ')}`);
});
