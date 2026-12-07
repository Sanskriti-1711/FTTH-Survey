// ── Live tape lock tests ──────────────────────────────────────────────────
// Run with:  npm test        (node --test tests/)
//
// The viewfinder locks after three frames that agree, and stops polling once
// it does. These tests pin that promise: two frames are not a lock, a refusal
// breaks the run, and a jump cannot lock on the frames before it.

import test from 'node:test';
import assert from 'node:assert/strict';

import { LOCK_FRAMES, LOCK_TOLERANCE_MM, nextLock } from '../lib/api/tapeLock.ts';

/** Feed a frame sequence through the rule; return the lock from each frame. */
function feed(frames: (number | null)[]) {
  let streak: number[] = [];
  const locks: ({ mm: number; frames: number } | null)[] = [];
  for (const mm of frames) {
    const step = nextLock(streak, mm);
    streak = step.streak;
    locks.push(step.lock);
  }
  return { streak, locks };
}

test('the contract is three frames within 15 mm', () => {
  assert.equal(LOCK_FRAMES, 3);
  assert.equal(LOCK_TOLERANCE_MM, 15);
});

test('three agreeing frames lock on the third', () => {
  const { locks } = feed([1000, 1008, 1010]);
  assert.deepEqual(locks, [null, null, { mm: 1010, frames: 3 }]);
});

test('two frames are not a lock', () => {
  const { locks, streak } = feed([1000, 1008]);
  assert.deepEqual(locks, [null, null]);
  assert.deepEqual(streak, [1000, 1008]);
});

test('the lock carries the newest frame, not the first', () => {
  const { locks } = feed([1000, 1014, 1015]);
  assert.deepEqual(locks[2], { mm: 1015, frames: 3 });
});

test('a spread of exactly 15 mm still locks', () => {
  const { locks } = feed([1000, 1007, 1015]);
  assert.deepEqual(locks[2], { mm: 1015, frames: 3 });
});

test('a spread of 16 mm does not lock', () => {
  const { locks } = feed([1000, 1008, 1016]);
  assert.equal(locks[2], null);
});

test('a refused frame breaks the run', () => {
  const { locks, streak } = feed([1000, 1008, null, 1005]);
  assert.deepEqual(locks, [null, null, null, null]);
  assert.deepEqual(streak, [1005]);
});

test('a jump cannot lock on the frames before it', () => {
  const { locks } = feed([1000, 1000, 1200, 1200, 1200]);
  assert.deepEqual(locks, [null, null, null, null, { mm: 1200, frames: 3 }]);
});

test('the streak keeps only the last three frames', () => {
  const { streak } = feed([1000, 1000, 1200, 1200]);
  assert.deepEqual(streak, [1000, 1200, 1200]);
});

test('a non-finite reading is treated as a refusal', () => {
  const { locks, streak } = feed([1000, Number.NaN, 1004]);
  assert.deepEqual(locks, [null, null, null]);
  assert.deepEqual(streak, [1004]);
});
