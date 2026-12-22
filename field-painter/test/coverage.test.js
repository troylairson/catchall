import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBS, buildField, lineFeet } from '../src/fields.js';
import { Coverage, starsFor } from '../src/coverage.js';

// Walk each line in small steps, like the cart does frame by frame.
function walk(cov, s, off = 0, step = 0.3) {
  const len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
  const ux = (s.x1 - s.x0) / len, uy = (s.y1 - s.y0) / len;
  const nx = -uy * off, ny = ux * off;
  let px = s.x0 + nx, py = s.y0 + ny;
  for (let d = step; d <= len + 1e-9; d += step) {
    const x = s.x0 + ux * d + nx, y = s.y0 + uy * d + ny;
    cov.paint(px, py, x, y);
    px = x; py = y;
  }
}

test('fields have the expected lines', () => {
  const [peewee, middle, friday] = JOBS.map(buildField);
  assert.equal(peewee.segs.length, 2 + 5);
  assert.equal(middle.segs.length, 2 + 2 + 9);
  assert.equal(friday.segs.length, 2 + 2 + 21);
  assert.equal(friday.L, 360);
  assert.equal(friday.W, 160);
  assert.equal(Math.round(lineFeet(friday.segs)), 360 * 2 + 160 * 23);
});

test('painting every line exactly earns three stars', () => {
  for (const job of JOBS) {
    const f = buildField(job);
    const cov = new Coverage(f.segs);
    for (const s of f.segs) walk(cov, s);
    assert.ok(cov.allDone, job.id);
    const st = cov.stats();
    assert.equal(st.coverage, 1);
    assert.ok(st.neatness > 0.999);
    assert.equal(st.stray, 0);
    assert.equal(st.stars, 3);
  }
});

test('a line painted 2 ft off target covers nothing and is stray', () => {
  const f = buildField(JOBS[0]);
  const cov = new Coverage(f.segs);
  walk(cov, f.segs[0], -2);
  assert.equal(cov.count, 0);
  assert.ok(cov.stats().stray > 100);
});

test('a slightly crooked line still covers but costs neatness', () => {
  const f = buildField(JOBS[0]);
  const cov = new Coverage(f.segs);
  walk(cov, f.segs[0], 0.3);
  assert.ok(cov.segDone(cov.segs[0]));
  const st = cov.stats();
  assert.ok(Math.abs(st.neatness - 0.7) < 0.01, String(st.neatness));
});

test('nearest finds the closest line and its foot point', () => {
  const f = buildField(JOBS[1]);
  const cov = new Coverage(f.segs);
  const nb = cov.nearest(60.4, 50);
  assert.equal(nb.seg.label, '10-yard line');
  assert.ok(Math.abs(nb.qx - 60) < 1e-9 && Math.abs(nb.d - 0.4) < 1e-9);
  assert.equal(cov.nearest(45, 50), null);
});

test('star thresholds', () => {
  assert.equal(starsFor({ coverage: 0.9, neatness: 1, strayShare: 0 }), 1);
  assert.equal(starsFor({ coverage: 0.99, neatness: 0.8, strayShare: 0 }), 2);
  assert.equal(starsFor({ coverage: 0.99, neatness: 0.9, strayShare: 0.1 }), 2);
  assert.equal(starsFor({ coverage: 0.99, neatness: 0.9, strayShare: 0.02 }), 3);
});

test('area coverage counts only cells inside the stencil', async () => {
  const { AreaCoverage } = await import('../src/coverage.js');
  // A 10 ft disc on a 0.5 ft grid, centred at (100, 50).
  const cell = 0.5, n = 24, ox = 100 - 6, oy = 50 - 6;
  const inside = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    inside[y * n + x] = Math.hypot(ox + (x + 0.5) * cell - 100, oy + (y + 0.5) * cell - 50) <= 5 ? 1 : 0;
  }
  const a = new AreaCoverage(inside, n, n, cell, ox, oy);
  assert.ok(a.total > 300);
  // Painting far outside the stencil does nothing.
  assert.equal(a.paint(0, 0, 20, 0, 1.5), 0);
  // One pass through the middle with a 3 ft nozzle covers a strip.
  a.paint(94, 50, 106, 50, 1.5);
  assert.ok(a.fraction > 0.2 && a.fraction < 0.45, String(a.fraction));
  // Sweeping back and forth every 2.5 ft covers it all.
  for (let y = 44; y <= 56; y += 2.5) a.paint(94, y, 106, y, 1.5);
  assert.equal(a.fraction, 1);
});
