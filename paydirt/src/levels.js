// Level N is always the same level: it's built from a seed, then checked.
import { W, H, ZONE, solve, straightRunRate } from './engine.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const FIRST = { slider: 1, shadow: 4, lunger: 7 };

function draft(n, rand) {
  const hard = Math.min(n, 24);
  const between = (lo, hi) => lo + rand() * (hi - lo);
  const rows = Math.min(13, 6 + Math.floor(hard / 3));
  const top = ZONE + 34;
  const bottom = H - ZONE - 62;
  const gap = (bottom - top) / (rows - 1);

  // Deal out a kind for each row, then shuffle.
  const kinds = [];
  if (n >= FIRST.shadow) kinds.push('shadow');
  if (n >= 9) kinds.push('shadow');
  if (n >= 16) kinds.push('shadow');
  if (n >= FIRST.lunger) kinds.push('lunger');
  if (n >= 11) kinds.push('lunger');
  if (n >= 18) kinds.push('lunger');
  while (kinds.length < rows) kinds.push(kinds.length % 2 ? 'slider' : 'post');
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }

  const defs = [];
  kinds.forEach((kind, i) => {
    const y = top + i * gap;
    if (kind === 'post') {
      const count = n < 3 ? 3 : n < 10 ? 4 : 5;
      const slot = W / count;
      for (let k = 0; k < count; k++) {
        const x = slot * (k + 0.5) + between(-0.26, 0.26) * slot;
        defs.push({ kind, x, y: y + between(-7, 7) });
      }
    } else if (kind === 'slider') {
      const speed = () => 46 + hard * 3.2 + rand() * 26;
      if (n >= 3 && rand() < 0.6) {
        // Two men splitting the field.
        const mid = between(W * 0.4, W * 0.6);
        for (const [a, b] of [[20, mid - 14], [mid + 14, W - 20]]) {
          defs.push({ kind, y, a, b, speed: speed(), phase: rand() * (b - a) * 2 });
        }
      } else {
        const a = 20;
        const b = W - 20;
        defs.push({ kind, y, a, b, speed: speed() * 1.35, phase: rand() * (b - a) * 2 });
      }
    } else if (kind === 'shadow') {
      defs.push({ kind, x: between(W * 0.35, W * 0.65), y, speed: 48 + hard * 1.4 });
    } else {
      const x = between(W * 0.2, W * 0.42);
      defs.push({ kind, x, y });
      defs.push({ kind, x: x + between(W * 0.34, W * 0.42), y: y + between(-8, 8) });
    }
  });
  return { n, defs };
}

/** The first draft that a run can beat with room to spare, but not by just holding up. */
export function makeLevel(n) {
  const lucky = n === 1 ? 0.35 : n < 4 ? 0.2 : 0.1;
  let margin = 3;
  for (let tries = 0; ; tries++) {
    if (tries && tries % 40 === 0) margin = Math.max(0, margin - 1);
    const level = draft(n, rng(n * 7919 + tries * 104729));
    if (straightRunRate(level) > lucky) continue;
    if (solve(level, { margin })) return { ...level, tries };
  }
}
