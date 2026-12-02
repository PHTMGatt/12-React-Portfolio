import test from 'node:test';
import assert from 'node:assert/strict';
import { SCREENS, cut, inside } from '../src/components/Featured3D/layers.js';

const number = (share) => Number.parseFloat(share);

test('every part lies inside its picture and has a size', () => {
  for (const { width, height, parts } of Object.values(SCREENS)) {
    for (const { rect: [left, top, right, bottom] } of parts) {
      assert.ok(left >= 0 && top >= 0 && right <= width && bottom <= height);
      assert.ok(right > left && bottom > top);
    }
  }
});

test('a part stands on the page or exactly on top of another part', () => {
  for (const { parts } of Object.values(SCREENS)) {
    const tops = new Set([0, ...parts.map((part) => part.floor + part.lift)]);
    for (const part of parts) {
      assert.ok(part.lift > 0);
      assert.ok(tops.has(part.floor), `${part.name} stands on nothing`);
    }
  }
});

test('the copy of the picture inside a part lines up with the picture', () => {
  const { width, height, parts } = SCREENS['zombies-hub-2'];
  for (const part of parts) {
    const { box, picture } = cut(part, width, height);
    // The copy is as wide as the whole picture, and starts where the picture starts.
    assert.ok(Math.abs((number(box.width) * number(picture.width)) / 100 - 100) < 0.01);
    assert.ok(Math.abs((number(box.height) * number(picture.height)) / 100 - 100) < 0.01);
    assert.ok(Math.abs(number(box.left) + (number(box.width) * number(picture.left)) / 100) < 0.01);
    assert.ok(Math.abs(number(box.top) + (number(box.height) * number(picture.top)) / 100) < 0.01);
  }
});

test('the eye stays near the picture', () => {
  assert.equal(inside(300, 600), 300);
  assert.equal(inside(99999, 600), 1320);
  assert.equal(inside(-99999, 600), -720);
});
