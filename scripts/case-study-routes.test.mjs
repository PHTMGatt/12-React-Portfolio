import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

// A case study without its own metadata falls back to the not-found
// directives (noindex, "page could not be found"), so every slug must be
// registered in pageMetadata.js and listed in the sitemap.
test('every case study has route metadata and a sitemap entry', async () => {
  const [caseStudies, metadata, sitemap] = await Promise.all([
    fs.readFile('src/data/caseStudies.js', 'utf8'),
    fs.readFile('src/data/pageMetadata.js', 'utf8'),
    fs.readFile('public/sitemap.xml', 'utf8'),
  ]);
  const slugs = [...caseStudies.matchAll(/\bslug: '([^']+)'/g)].map((match) => match[1]);
  assert.ok(slugs.length > 0, 'caseStudies.js should declare case studies');
  for (const slug of slugs) {
    assert.ok(metadata.includes(`'/work/${slug}': {`), `${slug} needs an entry in pageMetadata.js`);
    assert.ok(
      sitemap.includes(`<loc>https://one2-react-portfolio.onrender.com/work/${slug}</loc>`),
      `${slug} needs a sitemap entry`
    );
  }
});

// Engineers check claims against code. Links are pinned to a commit so the
// file they open is the one the text describes, even after the repo moves on.
test('every featured case study links its decisions to pinned source files', async () => {
  const [summaries, stories, page] = await Promise.all([
    fs.readFile('src/data/caseStudies.js', 'utf8'),
    fs.readFile('src/data/caseStudyStories.js', 'utf8'),
    fs.readFile('src/pages/CaseStudy/CaseStudy.jsx', 'utf8'),
  ]);
  const featured = [...summaries.matchAll(/\bslug: '([^']+)',\s+featured: true/g)].map((match) => match[1]);
  assert.ok(featured.length > 0, 'caseStudies.js should feature case studies');
  for (const slug of featured) {
    const summary = summaries.slice(summaries.indexOf(`slug: '${slug}'`));
    const repo = summary.match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+/)[0];
    const story = stories.slice(stories.indexOf(`'${slug}': {`)).split(/\n  \},/)[0];
    const links = [...story.matchAll(/code: '([^']+)'/g)].map((match) => match[1]);
    assert.ok(links.length >= 3, `${slug} should explain at least three decisions`);
    for (const link of links) {
      assert.ok(link.startsWith(`${repo}/blob/`), `${link} should point at ${repo}`);
      assert.match(link, /\/blob\/[0-9a-f]{40}\/\S+\.\w+$/, `${link} should be pinned to a full commit`);
    }
  }
  assert.match(page, /study\.decisions\.map/, 'the case-study page should show the decisions');
});

// The page reads these for every study: one without them crashes when opened
// (the armour row's case study did, 2026-12-22).
test('every case study has the text its page needs', async () => {
  const [summaries, stories] = await Promise.all([
    fs.readFile('src/data/caseStudies.js', 'utf8'),
    fs.readFile('src/data/caseStudyStories.js', 'utf8'),
  ]);
  for (const [, slug] of summaries.matchAll(/\bslug: '([^']+)'/g)) {
    assert.ok(stories.includes(`'${slug}': {`), `${slug} has a story`);
    const story = stories.slice(stories.indexOf(`'${slug}': {`)).split(/\n  \},/)[0];
    for (const part of ['problem:', 'approach: [', 'outcome:']) assert.ok(story.includes(part), `${slug} has ${part}`);
  }
});
