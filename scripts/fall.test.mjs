import test from 'node:test';
import assert from 'node:assert/strict';
import { FALL_AT, KINDS, LIFT_AT, landingOrder, nextMove, pieceStart } from '../src/components/Featured3D/fall.js';

const viewHeight = 900;

test('pieces always come from above, and never from higher than the room there is', () => {
  for (const kind of Object.keys(KINDS)) {
    for (const room of [-20, 0, 12, 80, 1000]) {
      for (let i = 0; i < 60; i += 1) {
        const { y } = pieceStart(kind, { i, count: 60, room });
        assert.ok(y <= 0);
        assert.ok(-y <= Math.max(0, room));
      }
    }
  }
});

test('a piece starts from the same place every time', () => {
  const piece = { i: 7, count: 20, room: 200 };
  assert.deepEqual(pieceStart('letter', piece), pieceStart('letter', piece));
});

test('long text does not take longer than short text', () => {
  for (const [kind, { spread, loose, time }] of Object.entries(KINDS)) {
    assert.ok(spread + loose + time <= 1500);
    for (const count of [1, 2, 26, 200]) {
      for (let i = 0; i < count; i += 1) {
        const one = pieceStart(kind, { i, count, room: 200 });
        assert.ok(one.delay + one.time <= spread + loose + time + 1e-6);
      }
    }
  }
});

test('the bottom line lands first, each line from left to right', () => {
  const at = (top, left) => ({ rect: { top, left } });
  const pieces = [at(10, 0), at(10.2, 50), at(40, 0), at(39.8, 50)].sort(landingOrder);
  assert.deepEqual(
    pieces.map(({ rect }) => [Math.round(rect.top), rect.left]),
    [[40, 0], [40, 50], [10, 0], [10, 50]]
  );
});

test('text falls on the way down and lifts on the way back, with a gap between', () => {
  const at = (placed, share) => nextMove({ placed, top: viewHeight * share, bottom: viewHeight * share + 40, viewHeight });
  assert.equal(at(false, 0.99), null);
  assert.equal(at(false, FALL_AT - 0.01), 'fall');
  assert.equal(at(true, 0.5), null);
  assert.equal(at(true, (FALL_AT + LIFT_AT) / 2), null);
  assert.equal(at(false, (FALL_AT + LIFT_AT) / 2), null);
  assert.equal(at(true, LIFT_AT + 0.01), 'lift');
});

test('text that was scrolled straight past is never left out', () => {
  assert.equal(nextMove({ placed: false, top: -400, bottom: -300, viewHeight }), 'set');
  assert.equal(nextMove({ placed: true, top: -400, bottom: -300, viewHeight }), null);
});
