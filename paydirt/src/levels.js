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

export const FIRST = { slider: 1, lunger: 4 };

function draft(n, rand) {
  const hard = Math.min(n, 24);
  const between = (lo, hi) => lo + rand() * (hi - lo);
  const rows = Math.min(11, 6 + Math.floor(hard / 4));
  const top = ZONE + 34;
  const bottom = H - ZONE - 62;
  const gap = (bottom - top) / (rows - 1);

  // Deal out a kind for each row, then shuffle.
  const kinds = [];
  for (const from of [FIRST.lunger, 8, 13, 18]) if (n >= from) kinds.push('lunger');
  while (kinds.length < rows) kinds.push(kinds.length % 2 ? 'slider' : 'shadow');
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }

  // No divers in your face at the snap: swap one out of the row by the start.
  if (kinds[rows - 1] === 'lunger') {
    const j = kinds.findIndex((k) => k !== 'lunger');
    [kinds[rows - 1], kinds[j]] = [kinds[j], kinds[rows - 1]];
  }

  // How often a row gets two men, each guarding his own side.
  const pairs = Math.min(0.6, 0.1 + hard * 0.025);

  const defs = [];
  kinds.forEach((kind, i) => {
    const y = top + i * gap;
    const mid = between(W * 0.4, W * 0.6);
    const zones = rand() < pairs ? [[20, mid - 14], [mid + 14, W - 20]] : [[20, W - 20]];
    for (const [a, b] of zones) {
      const who = { kind, y: y + between(-7, 7), a, b };
      if (kind === 'slider') {
        const speed = (50 + hard * 3 + rand() * 26) * (zones.length === 1 ? 1.35 : 1);
        defs.push({ ...who, speed, chase: 24 + hard * 1.1, phase: rand() * (b - a) * 2 });
      } else {
        const x = a + (b - a) * between(0.25, 0.75);
        defs.push({ ...who, x, speed: kind === 'shadow' ? 34 + hard * 1.4 : 30 });
      }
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
