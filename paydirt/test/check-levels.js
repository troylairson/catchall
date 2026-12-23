import test from 'node:test';
import assert from 'node:assert/strict';
import { solve, H, ZONE } from '../src/engine.js';
import { makeLevel } from '../src/levels.js';

/** Shared by the levels-*.test.js files, which node runs side by side. */
export function checkLevels(from, to) {
  test(`levels ${from}-${to} are beatable, repeatable, and start with room`, () => {
    for (let n = from; n <= to; n++) {
      const level = makeLevel(n);
      assert.ok(solve(level, { margin: 1 }), `level ${n}`);
      for (const d of level.defs) assert.ok(d.y < H - ZONE - 40, `level ${n} crowds the start`);
      assert.ok(level.defs.every((d) => d.speed > 0), `level ${n} has someone standing still`);
      if (n % 10 === 0) assert.deepEqual(makeLevel(n), level);
    }
  });
}
