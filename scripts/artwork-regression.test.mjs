import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';

const read = (path) => fs.readFile(path, 'utf8');

// Approved assets reconciled from main at a3eea0f. Update these fingerprints
// only when a newly approved replacement has been visually reviewed.
const approvedArtwork = {
  'Banking System': '81dc95293e79685fbd1b5e56db901ce6464e9d9abeb61d4361ccac4c4d309799',
  'Clash Commander': 'b2f59289d891ba524cabdf89bf1055028b54b6338f592d96ff50c050d29cd2d4',
  'Clash Suite': '69393f656cbf761da79bc582364886ec3005897e21ca069f0774d6e1e7bca986',
};

test('approved artwork bytes are preserved, not replaced with substitutes', async () => {
  for (const [name, digest] of Object.entries(approvedArtwork)) {
    const bytes = await fs.readFile(`src/assets/photos/${name}.webp`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, `${name} must use the reviewed artwork`);
  }
});

const collectMatches = (source, regex) => [...source.matchAll(regex)].map((match) => match[1]);

test('every Portfolio project card and case study is wired to artwork', async () => {

  const [screenshots, projects, caseStudies] = await Promise.all([
    read('src/data/screenshots.js'),
    read('src/data/projects.js'),
    read('src/data/caseStudies.js'),
  ]);

  const activeProjects = projects.match(/export const projects = \[([\s\S]*?)\n\];/);
  assert(activeProjects, 'projects.js should expose the active projects array');

  const projectIds = collectMatches(activeProjects[1], /\bid: '([^']+)'/g);
  const projectImageIds = collectMatches(activeProjects[1], /\bimage: screenshotFor\('([^']+)'\)/g);
  assert(projectIds.length > 0, 'Portfolio should contain active project cards');
  assert.equal(projectImageIds.length, projectIds.length, 'Every active Portfolio project card must declare an image');

  for (const id of projectIds) {
    assert(projectImageIds.includes(id), `${id} should use its matching screenshotFor() artwork`);
    assert.match(
      screenshots,
      new RegExp(`['\"]?${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['\"]?: artwork\\(`),
      `${id} should resolve to canonical artwork in screenshots.js`
    );
  }

  // Case studies import canonical artwork one image at a time (generated/<file>.js)
  // so the home page bundle stays small; each file must also be a Work-card image.
  const caseStudySlugs = collectMatches(caseStudies, /\bslug: '([^']+)'/g);
  const artImports = new Map(
    [...caseStudies.matchAll(/^import (\w+) from '\.\.\/assets\/photos\/generated\/([^']+)\.js';$/gm)].map((m) => [m[1], m[2]])
  );
  const caseStudyImageBindings = collectMatches(caseStudies, /\bimage: (\w+),/g);
  assert(caseStudySlugs.length > 0, 'Portfolio should contain case studies');
  assert.equal(caseStudyImageBindings.length, caseStudySlugs.length, 'Every case study must declare visible artwork');
  assert.doesNotMatch(caseStudies, /\bimage:\s*null\b/, 'Case studies must not fall back to blank artwork panels');

  for (const binding of caseStudyImageBindings) {
    const file = artImports.get(binding);
    assert(file, `${binding} should be imported from src/assets/photos/generated/`);
    assert.match(
      screenshots,
      new RegExp(`: artwork\\('${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`),
      `${file} case-study artwork should also be canonical Work-card artwork in screenshots.js`
    );
  }

  assert.match(screenshots, /'banking-system': artwork\('Banking System Run\.png'\)/);
  assert.match(screenshots, /'clash-commander': artwork\('Clash Commander\.webp', \{ illustration: true \}\)/);
  assert.match(screenshots, /'clash-suite': artwork\('Clash Suite\.webp'\)/);
  assert.match(caseStudies, /^import clashSuiteArt from '\.\.\/assets\/photos\/generated\/Clash Suite\.webp\.js';$/m);
  assert.match(
    caseStudies,
    /slug: 'clash-automation'[\s\S]*image: clashSuiteArt,/,
    'Clash of Clans Discord Suite should use its own artwork rather than a blank or borrowed card image'
  );
});

test('pictures that are drawn, not captured, say so', async () => {
  const [screenshots, studies, component] = await Promise.all([
    read('src/data/screenshots.js'),
    read('src/data/caseStudies.js'),
    read('src/components/ProjectImage/ProjectImage.jsx'),
  ]);
  for (const id of ['fairway-finder', 'candidate-search', 'weather-app', 'war-oracle', 'clash-commander', 'raspbi-pilot', 'captain-hook', 'portfolio']) {
    assert.match(
      screenshots,
      new RegExp(`'?${id}'?: artwork\\('[^']+', \\{ illustration: true \\}\\)`),
      `${id} keeps its Illustration label until a real capture replaces the picture`
    );
  }
  assert.match(studies, /slug: 'fairway-finder'[\s\S]*?illustration: true,[\s\S]*?imageAlt: 'Illustration of/);
  assert.match(component, />Illustration</);
});
