// Tracks how much of each target line has been painted, and how neatly.
// Each line is sampled every `step` feet; a sample counts as painted when the
// sprayer passes within `hit` feet of it. Paint laid more than `near` feet
// from every line is stray.

export function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - x0) * dx + (py - y0) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = x0 + t * dx, qy = y0 + t * dy;
  return { d: Math.hypot(px - qx, py - qy), t, qx, qy };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function starsFor({ coverage, neatness, strayShare }) {
  let s = 1;
  if (coverage >= 0.97 && neatness >= 0.7) s++;
  if (s === 2 && neatness >= 0.85 && strayShare <= 0.06) s++;
  return s;
}

export class Coverage {
  constructor(segs, { step = 0.5, hit = 0.5, near = 1 } = {}) {
    Object.assign(this, { step, hit, near, cell: 2 });
    this.segs = segs.map((s, id) => ({ ...s, id, len: Math.hypot(s.x1 - s.x0, s.y1 - s.y0), n: 0, done: 0 }));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of this.segs) {
      x0 = Math.min(x0, s.x0, s.x1); y0 = Math.min(y0, s.y0, s.y1);
      x1 = Math.max(x1, s.x0, s.x1); y1 = Math.max(y1, s.y0, s.y1);
    }
    this.ox = x0 - 4; this.oy = y0 - 4;
    this.gw = Math.ceil((x1 - x0 + 8) / this.cell) + 1;
    this.gh = Math.ceil((y1 - y0 + 8) / this.cell) + 1;
    this.grid = Array.from({ length: this.gw * this.gh }, () => []);
    const xs = [], ys = [], ss = [];
    for (const s of this.segs) {
      const n = Math.max(1, Math.round(s.len / step));
      for (let k = 0; k <= n; k++) {
        const x = s.x0 + (s.x1 - s.x0) * (k / n), y = s.y0 + (s.y1 - s.y0) * (k / n);
        this.grid[this.cellIndex(x, y)].push(xs.length);
        xs.push(x); ys.push(y); ss.push(s.id); s.n++;
      }
    }
    this.sx = Float64Array.from(xs); this.sy = Float64Array.from(ys); this.ss = Int32Array.from(ss);
    this.painted = new Uint8Array(xs.length);
    this.total = xs.length; this.count = 0;
    this.onLen = 0; this.offSum = 0; this.overLen = 0;
  }

  cx(x) { return Math.max(0, Math.min(this.gw - 1, Math.floor((x - this.ox) / this.cell))); }
  cy(y) { return Math.max(0, Math.min(this.gh - 1, Math.floor((y - this.oy) / this.cell))); }
  cellIndex(x, y) { return this.cy(y) * this.gw + this.cx(x); }

  each(xa, ya, xb, yb, fn) {
    const c0 = this.cx(xa), c1 = this.cx(xb), r0 = this.cy(ya), r1 = this.cy(yb);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) for (const i of this.grid[r * this.gw + c]) fn(i);
  }

  // Closest target line within r feet of (x, y), or null.
  nearest(x, y, r = this.near) {
    const ids = [];
    this.each(x - r, y - r, x + r, y + r, (i) => { if (!ids.includes(this.ss[i])) ids.push(this.ss[i]); });
    let best = null;
    for (const id of ids) {
      const s = this.segs[id];
      const q = segDist(x, y, s.x0, s.y0, s.x1, s.y1);
      if (q.d <= r && (!best || q.d < best.d)) best = { seg: s, ...q };
    }
    return best;
  }

  // Record paint sprayed from (xa, ya) to (xb, yb).
  paint(xa, ya, xb, yb) {
    const h = this.hit;
    let fresh = 0;
    this.each(Math.min(xa, xb) - h, Math.min(ya, yb) - h, Math.max(xa, xb) + h, Math.max(ya, yb) + h, (i) => {
      if (this.painted[i]) return;
      if (segDist(this.sx[i], this.sy[i], xa, ya, xb, yb).d <= h) {
        this.painted[i] = 1; this.count++; this.segs[this.ss[i]].done++; fresh++;
      }
    });
    const len = Math.hypot(xb - xa, yb - ya);
    let stray = false;
    if (len > 0) {
      const nb = this.nearest((xa + xb) / 2, (ya + yb) / 2);
      if (nb) { this.onLen += len; this.offSum += nb.d * len; } else { this.overLen += len; stray = true; }
    }
    return { fresh, stray };
  }

  get fraction() { return this.total ? this.count / this.total : 0; }
  segFraction(s) { return s.done / s.n; }
  segDone(s, th = 0.97) { return s.done / s.n >= th; }
  get allDone() { return this.segs.every((s) => this.segDone(s)); }

  stats() {
    const coverage = this.fraction;
    const neatness = this.onLen ? clamp01(1 - this.offSum / this.onLen / this.near) : 0;
    const stray = this.overLen;
    const strayShare = stray / (stray + this.onLen || 1);
    const r = { coverage, neatness, stray, strayShare };
    return { ...r, stars: starsFor(r) };
  }
}

// Coverage of a filled stencil shape. `inside` marks the grid cells (each
// `cell` feet square, the grid's top-left corner at ox, oy) that are part of
// the shape; a cell is painted when the nozzle's centre passes within r feet
// of the cell's centre.
export class AreaCoverage {
  constructor(inside, w, h, cell, ox, oy) {
    Object.assign(this, { inside, w, h, cell, ox, oy });
    this.painted = new Uint8Array(w * h);
    this.total = inside.reduce((n, v) => n + (v ? 1 : 0), 0);
    this.count = 0;
  }

  paint(xa, ya, xb, yb, r) {
    const { cell, ox, oy, w, h } = this;
    const c0 = Math.max(0, Math.floor((Math.min(xa, xb) - r - ox) / cell));
    const c1 = Math.min(w - 1, Math.floor((Math.max(xa, xb) + r - ox) / cell));
    const r0 = Math.max(0, Math.floor((Math.min(ya, yb) - r - oy) / cell));
    const r1 = Math.min(h - 1, Math.floor((Math.max(ya, yb) + r - oy) / cell));
    let fresh = 0;
    for (let y = r0; y <= r1; y++) {
      for (let x = c0; x <= c1; x++) {
        const i = y * w + x;
        if (!this.inside[i] || this.painted[i]) continue;
        if (segDist(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, xa, ya, xb, yb).d <= r) {
          this.painted[i] = 1; this.count++; fresh++;
        }
      }
    }
    return fresh;
  }

  fillAll() {
    for (let i = 0; i < this.inside.length; i++) if (this.inside[i]) this.painted[i] = 1;
    this.count = this.total;
  }

  get fraction() { return this.total ? this.count / this.total : 1; }
}
