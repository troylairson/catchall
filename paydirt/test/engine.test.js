import test from 'node:test';
import assert from 'node:assert/strict';
import { newPlay, step, solve, sliderX, spotText, GOAL, YARD, W, START } from '../src/engine.js';

const run = (s, dx, dy, secs) => {
  for (let i = 0; i < secs * 120 && !s.result; i++) step(s, dx, dy, 1 / 120);
  return s;
};

test('an empty field is a touchdown', () => {
  assert.equal(run(newPlay({ defs: [] }), 0, -1, 10).result, 'touchdown');
});

test('running into a defender is a tackle', () => {
  const s = run(newPlay({ defs: [{ kind: 'shadow', speed: 0, x: START.x, y: 300 }] }), 0, -1, 10);
  assert.equal(s.result, 'tackle');
  assert.equal(s.tackler, 0);
});

test('the sidelines hold you in, and diagonals are no faster', () => {
  const s = run(newPlay({ defs: [] }), 1, 0, 5);
  assert.ok(s.player.x < W && s.result === null);
  const a = run(newPlay({ defs: [] }), 0, -1, 1).player;
  const b = run(newPlay({ defs: [] }), 1, -1, 1).player;
  assert.ok(Math.abs(Math.hypot(b.x - START.x, b.y - START.y) - (START.y - a.y)) < 0.01);
});

test('sliders stay between their marks', () => {
  const d = { a: 20, b: 340, speed: 90, phase: 50 };
  for (let t = 0; t < 30; t += 0.05) {
    const x = sliderX(d, t);
    assert.ok(x >= 20 && x <= 340);
  }
});

test('every kind of defender comes toward you when you are in front of him', () => {
  const kinds = [
    { kind: 'slider', a: 20, b: 340, speed: 60, chase: 40, phase: 200 },
    { kind: 'shadow', x: 220, speed: 50 },
    { kind: 'lunger', x: 220, speed: 34 },
  ];
  for (const d of kinds) {
    const s = newPlay({ defs: [{ ...d, y: START.y - 95 }] });
    s.player.x = 100;
    run(s, 0, 0, 1);
    assert.ok(s.defs[0].x < 195, d.kind);
  }
});

test('a lunger goes where you were, then is harmless on the turf', () => {
  const s = newPlay({ defs: [{ kind: 'lunger', speed: 34, x: 180, y: START.y - 116 }] });
  run(s, 0, -1, 0.4);
  while (!s.result && s.defs[0].mode !== 'dive') run(s, 1, 0, 1 / 120);
  run(s, 1, 0, 0.6);
  assert.equal(s.result, null);
  assert.equal(s.defs[0].mode, 'down');
  s.player.x = s.defs[0].x;
  s.player.y = s.defs[0].y;
  run(s, 0, 0, 0.1);
  assert.equal(s.result, null);
});

test('spots read like football', () => {
  assert.equal(spotText(GOAL + 20 * YARD), 'at the 20');
  assert.equal(spotText(GOAL + 50 * YARD), 'at midfield');
  assert.equal(spotText(GOAL + 80 * YARD), 'at your own 20');
});

test('the solver says no when there is no way through', () => {
  const defs = [];
  for (let x = 10; x < W; x += 20) defs.push({ kind: 'shadow', speed: 0, x, y: 300 });
  assert.equal(solve({ defs }), null);
});
