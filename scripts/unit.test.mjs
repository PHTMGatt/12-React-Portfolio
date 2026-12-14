import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { validateEmail } from '../src/utils/validation.js';
import { readPreference, writePreference } from '../src/utils/storage.js';

test('contact validation accepts plus tags and rejects incomplete addresses', () => {
  for (const email of ['person+project@example.com', ' hello@example.co.uk ', 'a.b@example.org']) assert(validateEmail(email));
  for (const email of ['', 'hello', 'x@y', 'x y@example.com', null]) assert(!validateEmail(email));
});
test('blocked browser storage uses safe defaults instead of crashing', () => {
  globalThis.window = { get localStorage() { throw new Error('Blocked'); } };
  assert.equal(readPreference('theme', 'dark'), 'dark');
  assert.doesNotThrow(() => writePreference('theme', 'light'));
  delete globalThis.window;
});

test('primary external-link surfaces announce new-tab behavior', async () => {
  const files = [
    '../src/components/Footer/Footer.jsx',
    '../src/pages/Contact/Contact.jsx',
    '../src/pages/Resume/Resume.jsx',
  ];

  for (const file of files) {
    const source = await readFile(new URL(file, import.meta.url), 'utf8');
    const externalLinks = source.match(/<a\b(?=[^>]*target="_blank")[^>]*>[\s\S]*?<\/a>/g) ?? [];

    assert(externalLinks.length > 0, `${file} should contain external links`);
    for (const link of externalLinks) {
      assert.match(link, /rel="noopener noreferrer"/, `${file} external links should be protected`);
      assert.match(link, /opens in a new tab/, `${file} external links should announce new-tab behavior`);
    }
  }
});

test('spoken new-tab notes are separated from the link text', async () => {
  // JSX drops the line break before the hidden note, so without its own leading
  // space a screen reader hears "LinkedIn(opens in a new tab)" as one word.
  const root = new URL('../src/', import.meta.url);
  const files = (await readdir(root, { recursive: true })).filter((file) => file.endsWith('.jsx'));
  const glued = [];
  for (const file of files) {
    const source = await readFile(new URL(file.replaceAll('\\', '/'), root), 'utf8');
    if (source.includes('className="sr-only">(opens')) glued.push(file);
  }
  assert.deepEqual(glued, []);
});

test('contact form comes before the other contact links in reading order', async () => {
  // Phones show the form first (grid areas in Contact.css). Keyboard and screen
  // reader order follows the markup, so the markup has to agree.
  const source = await readFile(new URL('../src/pages/Contact/Contact.jsx', import.meta.url), 'utf8');
  const form = source.indexOf('className="contact__card ');
  const links = source.indexOf('className="contact__alt"');
  assert(form > 0 && links > 0, 'both blocks should exist');
  assert(form < links, 'the form should come first in the markup');
});

test('project pictures are not called screenshots, because many are artwork', async () => {
  const read = (file) => readFile(new URL(file, import.meta.url), 'utf8');
  for (const file of ['../src/components/ProjectCard/ProjectCard.jsx', '../src/pages/CaseStudy/CaseStudy.jsx']) {
    assert.doesNotMatch(await read(file), /`Screenshot of/, file);
  }
  assert.doesNotMatch(await read('../src/pages/Portfolio/Portfolio.jsx'), /captured while/);
});

test('the quiz card says which pull requests run its tests', async () => {
  // The quiz's tests.yml runs on pull requests into develop and main, not on every pull request,
  // and deploy.yml fires when a pull request into main is merged.
  const source = await readFile(new URL('../src/data/projects.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /Cypress tests on every pull request/);
  assert.match(source, /Cypress component tests run on pull requests to main, and a merged pull request triggers the Render deploy/);
});
