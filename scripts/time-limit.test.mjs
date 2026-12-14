import test from 'node:test';
import assert from 'node:assert/strict';
import withTimeLimit from '../src/utils/withTimeLimit.js';

test('gives up on work that never answers', async () => {
  await assert.rejects(withTimeLimit(new Promise(() => {}), 10), /No answer within 10 ms/);
});

test('passes a result or an error straight through', async () => {
  assert.equal(await withTimeLimit(Promise.resolve('sent'), 1000), 'sent');
  await assert.rejects(withTimeLimit(Promise.reject(new Error('refused')), 1000), /refused/);
});

test('leaves no timer running once the work is done', async () => {
  const before = process.getActiveResourcesInfo().filter((name) => name === 'Timeout').length;
  await withTimeLimit(Promise.resolve(), 60_000);
  assert.equal(process.getActiveResourcesInfo().filter((name) => name === 'Timeout').length, before);
});
