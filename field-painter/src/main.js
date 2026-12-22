import { JOBS, buildField, lineFeet } from './fields.js';
import { Coverage, AreaCoverage, segDist } from './coverage.js';
import { LOGOS, logoById, drawLogo } from './logos.js';
import * as sfx from './audio.js';

const PPF = 6;        // texture pixels per foot for the grass and paint layers
const M = 32;         // feet of grass drawn around the field
const VMAX = 7;       // walking pace, feet per second
const VSLOW = 3;      // with Shift held
const NOZZLE = 3;     // width of the wide logo nozzle, feet

const $ = (id) => document.getElementById(id);
const cv = $('game'), ctx = cv.getContext('2d');
const mini = $('mini'), mctx = mini.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const store = {
  get(k, d) { try { const v = localStorage.getItem('fieldPainter.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('fieldPainter.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

let vw = 0, vh = 0, dpr = 1;
let S = null;          // the field on screen
let paused = null;     // a job left mid-way, kept so it can be resumed
let mode = 'menu';     // menu | play | finale | done
let steady = store.get('steady', true);
let muted = store.get('muted', false);
let best = store.get('best', {});
const keys = new Set();
let pointer = null;
const cam = { x: 0, y: 0, z: 8, rot: 0, user: 1 };

/* ---------- setup ---------- */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function bleachers(f) {
  return { x0: f.L * 0.2, x1: f.L * 0.8, y0: f.W + 15, y1: f.W + 29 };
}

function makeGrass(f, w, h) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#3c7a34';
  g.fillRect(0, 0, w, h);
  g.setTransform(PPF, 0, 0, PPF, M * PPF, M * PPF);
  const A = 6;
  g.fillStyle = '#468f3d';
  g.fillRect(-A, -A, f.L + 2 * A, f.W + 2 * A);
  for (let x = 0, i = 0; x < f.L; x += 15, i++) {
    g.fillStyle = i % 2 ? '#4d9b43' : '#43903a';
    g.fillRect(x, -A, Math.min(15, f.L - x), f.W + 2 * A);
  }
  // Blades of grass.
  g.setTransform(1, 0, 0, 1, 0, 0);
  const cols = ['#2f6a2a', '#5aa84d', '#397f32', '#67b457', '#336d2d'];
  const n = ((w * h) / 45) | 0;
  for (const col of cols) {
    g.fillStyle = col;
    for (let i = 0; i < n / cols.length; i++) {
      g.globalAlpha = 0.15 + Math.random() * 0.22;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.5, 2 + Math.random() * 3);
    }
  }
  g.globalAlpha = 1;
  g.setTransform(PPF, 0, 0, PPF, M * PPF, M * PPF);
  // Bleachers on the far side.
  const b = bleachers(f);
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.fillRect(b.x0 + 1.5, b.y0 + 1.5, b.x1 - b.x0, b.y1 - b.y0);
  g.fillStyle = '#b3b9bf';
  g.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
  g.fillStyle = '#8c949b';
  for (let y = b.y0 + 1.75; y < b.y1; y += 1.75) g.fillRect(b.x0, y, b.x1 - b.x0, 0.25);
  g.fillStyle = '#d3d7da';
  for (let k = 1; k < 4; k++) g.fillRect(b.x0 + ((b.x1 - b.x0) * k) / 4 - 0.8, b.y0, 1.6, b.y1 - b.y0);
  // Team bench and a water cooler on the near side.
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(f.L * 0.36 + 0.4, -11 + 0.5, f.L * 0.28, 1.5);
  g.fillStyle = '#8a6a43';
  g.fillRect(f.L * 0.36, -11, f.L * 0.28, 1.5);
  g.fillStyle = '#ee7322';
  g.beginPath(); g.arc(f.L * 0.67, -10.2, 0.95, 0, 7); g.fill();
  g.fillStyle = '#f4f4f2';
  g.beginPath(); g.arc(f.L * 0.67, -10.2, 0.55, 0, 7); g.fill();
  return c;
}

function makeCrowd(f) {
  const b = bleachers(f), out = [];
  const shirts = ['#8a1c2b', '#8a1c2b', '#f2c14e', '#f4f4f2', '#2c4a7a', '#3a3a3a', '#d65a31', '#6fa8dc'];
  for (let y = b.y0 + 0.9; y < b.y1 - 0.4; y += 1.75) {
    for (let x = b.x0 + 0.8; x < b.x1 - 0.6; x += 1.5) {
      if (Math.random() < 0.62) out.push({ x: x + Math.random() * 0.4, y, c: shirts[(Math.random() * shirts.length) | 0], d: Math.random() * 1.8, p: Math.random() * 6 });
    }
  }
  return out;
}

function newState(job) {
  const f = buildField(job), cov = new Coverage(f.segs);
  const gw = Math.ceil((f.L + 2 * M) * PPF), gh = Math.ceil((f.W + 2 * M) * PPF);
  const paint = makeCanvas(gw, gh), pctx = paint.getContext('2d');
  pctx.setTransform(PPF, 0, 0, PPF, M * PPF, M * PPF);
  const poles = [[-20, -16], [f.L + 20, -16], [-20, f.W + 16], [f.L + 20, f.W + 16]].map(([x, y]) => ({ x, y, on: -1 }));
  return {
    job, f, cov, gw, gh, grass: makeGrass(f, gw, gh), paint, pctx, poles, crowd: makeCrowd(f),
    cart: { x: -0.6, y: 0, h: 0, v: 0 }, spray: false, t: 0, ft: 0, dusk: 0, mist: [],
    wob: [Math.random() * 6, Math.random() * 6, Math.random() * 6],
    phase: 'lines', logo: null, paintFt: 0, strayRun: 0, lastHint: -99, target: null, tgtT: 0, crowdOn: false,
  };
}

/* ---------- painting ---------- */

function paintStroke(x0, y0, x1, y1) {
  const g = S.pctx;
  g.strokeStyle = '#f6f7f1';
  g.lineWidth = 1;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  // A little overspray mist at the edges.
  g.fillStyle = 'rgba(246,247,241,.4)';
  for (let i = 0; i < 3; i++) {
    const a = Math.random() * 6.283, r = 0.45 + Math.random() * 0.45;
    g.fillRect(x1 + Math.cos(a) * r, y1 + Math.sin(a) * r, 0.12, 0.12);
  }
}

// Paint along a line with a hand-made wobble, for the menu backdrop.
function prepaint(s, upto = 1) {
  const len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) * upto;
  const ux = (s.x1 - s.x0) / Math.hypot(s.x1 - s.x0, s.y1 - s.y0), uy = (s.y1 - s.y0) / Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
  let px = s.x0, py = s.y0;
  for (let d = 0.4; d <= len; d += 0.4) {
    const o = Math.sin(d * 0.09) * 0.08;
    const x = s.x0 + ux * d - uy * o, y = s.y0 + uy * d + ux * o;
    paintStroke(px, py, x, y);
    S.cov.paint(px, py, x, y);
    px = x; py = y;
  }
  return { x: px, y: py, h: Math.atan2(uy, ux) };
}

function makeBackdrop() {
  S = newState(JOBS[1]);
  const segs = S.cov.segs;
  for (const i of [0, 2, 4, 5]) prepaint(segs[i]);
  const end = prepaint(segs[6], 0.55);
  Object.assign(S.cart, end);
  S.spray = true;
  for (const s of segs) s.flag = S.cov.segDone(s);
  S.target = segs[6];
}

/* ---------- camera ---------- */

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  vw = window.innerWidth; vh = window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  cam.rot = vh > vw * 1.1 ? -Math.PI / 2 : 0;
  sizeMini();
}

const playZoom = () => clamp(Math.min(vw, vh) / 44, 6, 12);

function fitZoom() {
  const f = S.f, sx = f.L + 2 * M - 8, sy = f.W + 2 * M - 8;
  return 0.94 * (cam.rot ? Math.min((vh - 60) / sx, vw / sy) : Math.min(vw / sx, (vh - 60) / sy));
}

function toWorld(sx, sy) {
  const dx = (sx - vw / 2) / cam.z, dy = (sy - vh / 2) / cam.z;
  const c = Math.cos(-cam.rot), s = Math.sin(-cam.rot);
  return { x: cam.x + dx * c - dy * s, y: cam.y + dx * s + dy * c };
}

function applyCam(g) {
  g.translate(vw / 2, vh / 2);
  g.rotate(cam.rot);
  g.scale(cam.z, cam.z);
  g.translate(-cam.x, -cam.y);
}

/* ---------- update ---------- */

function update(dt) {
  if (!S) return;
  S.t += dt;
  for (const m of S.mist) m.life -= dt;
  S.mist = S.mist.filter((m) => m.life > 0);
  if (mode === 'menu') {
    const f = S.f, k = Math.min(1, dt * 2);
    cam.x += (S.cart.x + Math.sin(S.t * 0.07) * 40 - 10 - cam.x) * k;
    cam.y += (S.cart.y + Math.sin(S.t * 0.05) * 14 - 8 - cam.y) * k;
    cam.z = playZoom() * 0.75;
    if (Math.random() < dt * 20) S.mist.push({ x: S.cart.x + (Math.random() - 0.5) * 1.2, y: S.cart.y + (Math.random() - 0.5) * 1.2, life: 0.5 });
    return void f;
  }
  if (mode === 'play') updatePlay(dt);
  else updateFinale(dt);
}

function updatePlay(dt) {
  const c = S.cart, f = S.f;
  if (S.phase === 'pick') { sfx.rolling(0); sfx.spray(0); return; }
  let thr = 0, turn = 0, steering = false;
  const has = (...k) => k.some((x) => keys.has(x));
  if (has('ArrowUp', 'KeyW')) thr = 1;
  else if (has('ArrowDown', 'KeyS')) thr = -0.45;
  if (has('ArrowLeft', 'KeyA')) { turn -= 1.25; steering = true; }
  if (has('ArrowRight', 'KeyD')) { turn += 1.25; steering = true; }
  if (pointer) {
    const p = toWorld(pointer.sx, pointer.sy);
    const dx = p.x - c.x, dy = p.y - c.y, dist = Math.hypot(dx, dy);
    if (dist > 0.6) {
      const diff = wrap(Math.atan2(dy, dx) - c.h);
      turn = clamp(diff * 2.6, -1.5, 1.5);
      steering = Math.abs(diff) > 0.35;
      thr = clamp((dist - 1) / 7, 0, 1) * Math.max(0, Math.cos(diff));
    }
  }
  const vmax = has('ShiftLeft', 'ShiftRight') ? VSLOW : VMAX;
  c.v += (thr * vmax - c.v) * Math.min(1, dt * 2.2);
  const sp = Math.min(1, Math.abs(c.v) / VMAX), w = S.wob, t = S.t;
  // The cart never runs perfectly true on real grass.
  const wobble = (Math.sin(t * 1.3 + w[0]) + 0.7 * Math.sin(t * 2.7 + w[1]) + 0.4 * Math.sin(t * 6.1 + w[2])) * 0.07 * sp;
  c.h = wrap(c.h + (turn + wobble) * dt);

  // Steady hands: once you're close and lined up, the cart settles onto the line.
  if (steady && S.phase === 'lines' && S.spray && !steering && Math.abs(c.v) > 0.3) {
    const nb = S.cov.nearest(c.x, c.y, 1.6);
    if (nb) {
      let d = wrap(Math.atan2(nb.seg.y1 - nb.seg.y0, nb.seg.x1 - nb.seg.x0) - c.h);
      if (Math.abs(d) > Math.PI / 2) d = wrap(d + Math.PI);
      if (Math.abs(d) < 0.4) {
        const k = Math.min(1, dt * 3);
        c.h += d * k;
        if (nb.t > 0 && nb.t < 1) { c.x += (nb.qx - c.x) * k * 0.8; c.y += (nb.qy - c.y) * k * 0.8; }
      }
    }
  }

  const ox = c.x, oy = c.y;
  c.x = clamp(c.x + Math.cos(c.h) * c.v * dt, -M + 4, f.L + M - 4);
  c.y = clamp(c.y + Math.sin(c.h) * c.v * dt, -M + 4, f.W + 13);
  const moved = Math.hypot(c.x - ox, c.y - oy);

  if (S.spray && moved > 1e-4 && S.phase === 'logo') {
    logoSpray(ox, oy, c.x, c.y);
  } else if (S.spray && moved > 1e-4) {
    paintStroke(ox, oy, c.x, c.y);
    const r = S.cov.paint(ox, oy, c.x, c.y);
    S.paintFt += moved;
    if (Math.random() < 0.7) S.mist.push({ x: c.x + (Math.random() - 0.5) * 1.3, y: c.y + (Math.random() - 0.5) * 1.3, life: 0.45 });
    S.strayRun = r.stray ? S.strayRun + moved : 0;
    if (S.strayRun > 10 && S.t - S.lastHint > 25) {
      S.lastHint = S.t;
      toast("The paint's still on. Space or the round button turns it off.");
    }
  }
  sfx.rolling(sp);
  sfx.spray(S.spray && moved > 1e-3 ? 1 : 0);

  if (S.phase === 'lines') {
    for (const s of S.cov.segs) {
      if (!s.flag && S.cov.segDone(s)) { s.flag = true; sfx.chime(); toast(`${s.label} done`); }
    }
    S.tgtT -= dt;
    if (S.tgtT <= 0) { S.tgtT = 0.25; S.target = pickTarget(); }
    updateHud();
    if (S.cov.allDone) return enterPick();
  } else {
    updateHud();
    const L = S.logo, l = L.layers[L.i];
    if (l && l.cov.fraction >= 0.96) return nextLayer();
  }

  const look = clamp(c.v * 1.3, -3, 9), k = Math.min(1, dt * 2.5);
  cam.x += (c.x + Math.cos(c.h) * look - cam.x) * k;
  cam.y += (c.y + Math.sin(c.h) * look - cam.y) * k;
  cam.z += (playZoom() * cam.user * (S.phase === 'logo' ? 0.8 : 1) - cam.z) * k;
}

// The unfinished line nearest the cart gets the string.
function pickTarget() {
  let bestSeg = null, bd = Infinity;
  for (const s of S.cov.segs) {
    if (s.flag) continue;
    const d = segDist(S.cart.x, S.cart.y, s.x0, s.y0, s.x1, s.y1).d;
    if (d < bd) { bd = d; bestSeg = s; }
  }
  return bestSeg;
}

/* ---------- midfield logo ---------- */

function shades(hex) {
  const n = parseInt(hex.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255];
  return [0.94, 1, 1.05].map((k) => `rgb(${rgb.map((v) => Math.min(255, Math.round(v * k)))})`);
}

// Lay out a logo at midfield: a mask, a paint layer and a stencil sheet per colour.
function buildLogo(logo) {
  const f = S.f, size = Math.min(f.W * 0.45, 36), span = size + 4;
  const ox = f.L / 2 - span / 2, oy = f.W / 2 - span / 2, px = Math.ceil(span * PPF);
  const cell = 0.5, n = Math.ceil(span / cell);
  const layers = logo.layers.map((l) => {
    const mask = makeCanvas(px, px), mg = mask.getContext('2d');
    mg.setTransform(PPF * size, 0, 0, PPF * size, px / 2, px / 2);
    mg.fillStyle = '#000';
    l.draw(mg);
    const data = mg.getImageData(0, 0, px, px).data, inside = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const sx = Math.min(px - 1, Math.floor((x + 0.5) * cell * PPF)), sy = Math.min(px - 1, Math.floor((y + 0.5) * cell * PPF));
        inside[y * n + x] = data[(sy * px + sx) * 4 + 3] > 127 ? 1 : 0;
      }
    }
    const paint = makeCanvas(px, px);
    const stencil = makeCanvas(px, px), sg = stencil.getContext('2d');
    sg.fillStyle = 'rgba(238,236,226,.6)';
    sg.fillRect(0, 0, px, px);
    sg.globalCompositeOperation = 'destination-out';
    sg.drawImage(mask, 0, 0);
    return { ...l, mask, paint, pg: paint.getContext('2d'), stencil, shades: shades(l.color), cov: new AreaCoverage(inside, n, n, cell, ox, oy) };
  });
  return { logo, size, span, ox, oy, px, layers, i: 0 };
}

function logoFraction(L) {
  const t = L.layers.reduce((a, l) => a + l.cov.total, 0);
  return t ? L.layers.reduce((a, l) => a + l.cov.count, 0) / t : 1;
}

function logoSpray(xa, ya, xb, yb) {
  const L = S.logo, l = L.layers[L.i];
  if (!l) return;
  const g = l.pg;
  g.setTransform(PPF, 0, 0, PPF, -L.ox * PPF, -L.oy * PPF);
  g.strokeStyle = l.shades[(Math.random() * 3) | 0];
  g.lineWidth = NOZZLE;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.stroke();
  // The stencil keeps the paint inside the shape.
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(l.mask, 0, 0);
  g.globalCompositeOperation = 'source-over';
  l.cov.paint(xa, ya, xb, yb, NOZZLE / 2);
  if (Math.random() < 0.8) S.mist.push({ x: xb + (Math.random() - 0.5) * 3.4, y: yb + (Math.random() - 0.5) * 3.4, life: 0.45, c: l.color });
}

function enterPick() {
  S.phase = 'pick';
  setSpray(false);
  S.target = null;
  pointer = null;
  keys.clear();
  sfx.chime();
  renderPicker();
  showUi();
}

function renderPicker() {
  const pick = store.get('logo.' + S.job.id, S.job.logo);
  $('logoList').innerHTML = LOGOS.map((l) => `<button class="logobtn${l.id === pick ? ' pick' : ''}" data-logo="${l.id}"><canvas width="144" height="144" aria-hidden="true"></canvas><b>${l.name}</b><small>${l.layers.length === 1 ? 'One colour' : `${l.layers.length} colours`}</small></button>`).join('');
  $('logoList').querySelectorAll('button').forEach((b) => {
    const g = b.querySelector('canvas').getContext('2d');
    g.setTransform(120, 0, 0, 120, 72, 72);
    drawLogo(g, logoById(b.dataset.logo));
  });
  $('logoList').querySelector('.pick')?.focus({ preventScroll: true });
}

function chooseLogo(id) {
  if (!id) { S.logo = null; return startFinale(); }
  store.set('logo.' + S.job.id, id);
  S.logo = buildLogo(logoById(id));
  S.phase = 'logo';
  showUi();
  updateHud();
  toast(`The ${S.logo.layers[0].name.toLowerCase()} stencil is down at midfield. Sweep the wide nozzle over it.`);
}

function nextLayer() {
  const L = S.logo, done = L.layers[L.i];
  sfx.chime();
  L.i++;
  if (L.i >= L.layers.length) return startFinale();
  toast(`${done.name} done. Lifting the stencil; the ${L.layers[L.i].name.toLowerCase()} one goes down.`);
}

function startFinale() {
  mode = 'finale';
  S.ft = 0;
  S.spray = false;
  S.cart.v = 0;
  S.target = null;
  pointer = null;
  S.result = S.cov.stats();
  S.result.paintFt = S.paintFt;
  S.result.logo = S.logo ? logoFraction(S.logo) : null;
  S.result.logoName = S.logo ? S.logo.logo.name : '';
  if (S.logo) S.logo.i = S.logo.layers.length;
  S.phase = 'done';
  const id = S.job.id;
  best[id] = Math.max(best[id] || 0, S.result.stars);
  store.set('best', best);
  paused = null;
  sfx.spray(0); sfx.rolling(0); sfx.setBirds(false);
  showUi();
  updateHud();
}

function updateFinale(dt) {
  S.ft += dt;
  const f = S.f, k = reduce ? 1 : Math.min(1, dt * 1.3);
  cam.x += (f.L / 2 - cam.x) * k;
  cam.y += (f.W / 2 + 5 - cam.y) * k;
  cam.z += (fitZoom() - cam.z) * k;
  S.dusk = clamp(S.ft / 3, 0, 1);
  S.poles.forEach((p, i) => {
    if (p.on < 0 && S.ft > 2.6 + i * 0.45) { p.on = S.ft; sfx.clunk(); }
  });
  if (!S.crowdOn && S.ft > 4) { S.crowdOn = true; sfx.crowd(1); }
  if (mode === 'finale' && S.ft > 6) { mode = 'done'; showResult(); sfx.fanfare(); }
}

/* ---------- drawing ---------- */

function sun() {
  const p = mode === 'menu' ? 0.45 : S.cov.fraction;
  const a = Math.PI * 0.78 - p * 0.35, lf = 0.35 + 0.9 * p;
  return { dx: Math.cos(a) * lf, dy: Math.sin(a) * lf, alpha: 0.3 * (1 - S.dusk), p };
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#2f5f2a';
  ctx.fillRect(0, 0, cv.width, cv.height);
  if (!S) return;
  const f = S.f, sn = sun();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  applyCam(ctx);
  drawWorld(sn);
  ctx.restore();

  // Late-afternoon light warms as the job goes on, then dusk falls.
  ctx.globalCompositeOperation = 'multiply';
  const day = [255, 255 - 28 * sn.p, 255 - 72 * sn.p];
  const c = mix(day, [34, 44, 92], S.dusk);
  ctx.fillStyle = `rgb(${c})`;
  ctx.fillRect(0, 0, vw, vh);
  ctx.globalCompositeOperation = 'source-over';

  // Stadium lights: the field and stands come back at full colour under them.
  const lit = S.poles.reduce((n, p) => n + lightLevel(p), 0) / S.poles.length;
  if (lit > 0) {
    ctx.save();
    applyCam(ctx);
    ctx.beginPath();
    ctx.rect(-12, -14, f.L + 24, f.W + 44);
    ctx.clip();
    ctx.globalAlpha = lit * 0.92;
    drawWorld({ ...sn, alpha: 0 });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    const R = Math.hypot(f.L, f.W) * 0.45;
    for (const p of S.poles) {
      const li = lightLevel(p);
      if (!li) continue;
      const cx = p.x + (f.L / 2 - p.x) * 0.4, cy = p.y + (f.W / 2 - p.y) * 0.4;
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      gr.addColorStop(0, `rgba(255,226,170,${0.1 * li})`);
      gr.addColorStop(1, 'rgba(255,226,170,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    }
    ctx.restore();
    // Lamp glare, outside the clip.
    ctx.save();
    applyCam(ctx);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of S.poles) {
      const li = lightLevel(p);
      if (!li) continue;
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
      gr.addColorStop(0, `rgba(255,250,225,${li})`);
      gr.addColorStop(0.25, `rgba(255,240,200,${0.5 * li})`);
      gr.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(p.x - 10, p.y - 10, 20, 20);
    }
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';
  if (mode !== 'menu') drawMini();
}

function drawWorld(sn) {
  ctx.drawImage(S.grass, -M, -M, S.gw / PPF, S.gh / PPF);
  drawGuides();
  ctx.drawImage(S.paint, -M, -M, S.gw / PPF, S.gh / PPF);
  drawLogoLayers();
  drawStakes();
  drawPoles(sn);
  drawCrowd();
  drawCart(S.cart, sn);
  const a = ctx.globalAlpha;
  for (const m of S.mist) {
    ctx.fillStyle = m.c || '#ffffff';
    ctx.globalAlpha = a * m.life * 0.9;
    ctx.beginPath(); ctx.arc(m.x, m.y, 0.12 + (0.45 - m.life) * 0.4, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = a;
}

// 0 until a pole switches on, then a short flicker up to full.
function drawLogoLayers() {
  const L = S.logo;
  if (!L) return;
  for (const l of L.layers) ctx.drawImage(l.paint, L.ox, L.oy, L.span, L.span);
  const l = S.phase === 'logo' && L.layers[L.i];
  if (!l) return;
  ctx.drawImage(l.stencil, L.ox, L.oy, L.span, L.span);
  ctx.fillStyle = '#ff7a1a';
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ctx.fillRect(L.ox + x * L.span - 0.3, L.oy + y * L.span - 0.3, 0.6, 0.6);
}

function lightLevel(p) {
  if (p.on < 0) return 0;
  const t = S.ft - p.on;
  return t < 0.35 ? clamp(t / 0.35, 0, 1) * (0.5 + 0.5 * Math.random()) : 1;
}

function line(g, s) { g.moveTo(s.x0, s.y0); g.lineTo(s.x1, s.y1); }

function drawGuides() {
  // Marking-paint dots where each line goes.
  ctx.lineWidth = 0.16;
  ctx.setLineDash([0.5, 0.8]);
  ctx.strokeStyle = 'rgba(255,145,60,.85)';
  ctx.beginPath();
  for (const s of S.cov.segs) if (!s.flag && s !== S.target) line(ctx, s);
  ctx.stroke();
  ctx.setLineDash([]);
  if (S.target) {
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 0.09;
    ctx.beginPath(); line(ctx, S.target); ctx.stroke();
  }
}

function drawStakes() {
  const s = S.target;
  if (!s) return;
  for (const [x, y] of [[s.x0, s.y0], [s.x1, s.y1]]) {
    ctx.fillStyle = '#9c6b3c';
    ctx.fillRect(x - 0.22, y - 0.22, 0.44, 0.44);
    ctx.fillStyle = '#ff5a36';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1.3, y - 0.5); ctx.lineTo(x + 0.1, y - 1); ctx.fill();
  }
}

function drawPoles(sn) {
  const f = S.f;
  for (const p of S.poles) {
    if (sn.alpha > 0.01) {
      ctx.strokeStyle = `rgba(0,0,0,${sn.alpha * 0.75})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + sn.dx * 55, p.y + sn.dy * 55); ctx.stroke();
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(f.W / 2 - p.y, f.L / 2 - p.x));
    ctx.fillStyle = '#5a6168';
    ctx.fillRect(-0.9, -2.4, 1.8, 4.8);
    const lit = p.on >= 0;
    ctx.fillStyle = lit ? '#fffbe6' : '#c9cdd1';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ctx.fillRect(-0.6 + j * 0.65, -2.1 + i * 1.1, 0.5, 0.85);
    ctx.restore();
  }
}

function drawCrowd() {
  if (!S.crowdOn) return;
  const base = ctx.globalAlpha;
  for (const p of S.crowd) {
    const a = clamp((S.ft - 4 - p.d) / 0.6, 0, 1);
    if (!a) continue;
    ctx.globalAlpha = a * base;
    ctx.fillStyle = p.c;
    ctx.beginPath(); ctx.arc(p.x, p.y + Math.sin(S.t * 3 + p.p) * 0.06, 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = '#e0b48f';
    ctx.beginPath(); ctx.arc(p.x, p.y - 0.15, 0.28, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = base;
}

function drawCart(c, sn) {
  // Shadows first: the person is taller, so theirs reaches further.
  if (sn.alpha > 0.01) {
    ctx.fillStyle = `rgba(0,0,0,${sn.alpha})`;
    ctx.save();
    ctx.translate(c.x + sn.dx * 1.2, c.y + sn.dy * 1.2);
    ctx.rotate(c.h);
    ctx.fillRect(-1.6, -1.2, 3.2, 2.4);
    ctx.restore();
    const hx = c.x - Math.cos(c.h) * 4.3, hy = c.y - Math.sin(c.h) * 4.3;
    const L = 5.5;
    ctx.save();
    ctx.translate(hx + sn.dx * L * 0.5, hy + sn.dy * L * 0.5);
    ctx.rotate(Math.atan2(sn.dy, sn.dx));
    ctx.beginPath(); ctx.ellipse(0, 0, Math.hypot(sn.dx, sn.dy) * L * 0.5 + 0.6, 0.85, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.h);
  ctx.fillStyle = '#1e2023';
  for (const [x, y] of [[0.9, -1.45], [0.9, 1.05], [-1.5, -1.45], [-1.5, 1.05]]) ctx.fillRect(x, y, 0.9, 0.4);
  ctx.fillStyle = '#f06a1c';
  ctx.beginPath(); ctx.roundRect(-1.6, -1.1, 3.2, 2.2, 0.35); ctx.fill();
  if (S.phase === 'logo') {
    ctx.fillStyle = '#3b3f44';
    ctx.fillRect(1.1, -NOZZLE / 2, 0.35, NOZZLE);
  }
  ctx.fillStyle = '#e9ecef';
  ctx.beginPath(); ctx.arc(0.2, 0, 0.66, 0, 7); ctx.fill();
  ctx.strokeStyle = '#9aa1a8'; ctx.lineWidth = 0.08; ctx.stroke();
  ctx.fillStyle = '#d4372c';
  ctx.beginPath(); ctx.arc(0.2, 0, 0.22, 0, 7); ctx.fill();
  // Handle.
  ctx.strokeStyle = '#2b2d30'; ctx.lineWidth = 0.15; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1.6, -0.7); ctx.lineTo(-3.6, -0.95);
  ctx.moveTo(-1.6, 0.7); ctx.lineTo(-3.6, 0.95);
  ctx.moveTo(-3.6, -1); ctx.lineTo(-3.6, 1);
  ctx.stroke();
  // The groundskeeper.
  ctx.strokeStyle = '#c98f6a'; ctx.lineWidth = 0.3;
  ctx.beginPath(); ctx.moveTo(-4.3, -0.95); ctx.lineTo(-3.65, -0.9); ctx.moveTo(-4.3, 0.95); ctx.lineTo(-3.65, 0.9); ctx.stroke();
  ctx.fillStyle = '#2c4a7a';
  ctx.beginPath(); ctx.ellipse(-4.45, 0, 0.7, 1.25, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a1c2b';
  ctx.beginPath(); ctx.arc(-4.4, 0, 0.55, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-3.9, 0, 0.35, 0.45, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(-4.45, 0, 0.12, 0, 7); ctx.fill();
  ctx.restore();
}

function sizeMini() {
  if (!S) return;
  const f = S.f, pad = 6, ww = f.L + 2 * pad, hh = f.W + 2 * pad;
  const long = Math.min(150, vw * 0.32), portrait = cam.rot !== 0;
  const cw = portrait ? long * hh / ww : long, ch = portrait ? long : long * hh / ww;
  mini.width = Math.round(cw * dpr); mini.height = Math.round(ch * dpr);
  mini.style.width = cw + 'px'; mini.style.height = ch + 'px';
  S.mini = { cw, ch, s: long / ww, pad };
}

function drawMini() {
  const m = S.mini;
  if (!m) return;
  const g = mctx;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#2e6a2b';
  g.fillRect(0, 0, m.cw, m.ch);
  if (cam.rot) { g.translate(0, m.ch); g.rotate(-Math.PI / 2); }
  g.scale(m.s, m.s);
  g.translate(m.pad, m.pad);
  g.lineWidth = 1.6 / m.s;
  g.lineCap = 'round';
  for (const s of S.cov.segs) {
    const fr = S.cov.segFraction(s);
    g.strokeStyle = s === S.target ? '#ffe066' : 'rgba(255,150,70,.6)';
    g.globalAlpha = 1;
    g.beginPath(); line(g, s); g.stroke();
    g.strokeStyle = '#ffffff';
    g.globalAlpha = fr;
    g.beginPath(); line(g, s); g.stroke();
  }
  g.globalAlpha = 1;
  const L = S.logo;
  if (L) {
    const cur = S.phase === 'logo' && L.layers[L.i];
    if (cur) { g.globalAlpha = 0.35; g.drawImage(cur.mask, L.ox, L.oy, L.span, L.span); g.globalAlpha = 1; }
    for (const l of L.layers) g.drawImage(l.paint, L.ox, L.oy, L.span, L.span);
  }
  if (mode === 'play') {
    g.fillStyle = '#ff7a1a';
    g.beginPath(); g.arc(S.cart.x, S.cart.y, 3.2 / m.s, 0, 7); g.fill();
  }
}

/* ---------- UI ---------- */

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

let hudCache = '';
function updateHud() {
  const cov = S.cov, frac = cov.fraction;
  const done = cov.segs.filter((s) => s.flag).length;
  $('meterFill').style.width = (frac * 100).toFixed(1) + '%';
  if (mode === 'play' && S.phase === 'logo') {
    const L = S.logo, l = L.layers[L.i], lf = logoFraction(L);
    $('meterFill').style.width = (lf * 100).toFixed(1) + '%';
    const st = l ? `${L.logo.name} logo · ${l.name} stencil ${Math.floor(l.cov.fraction * 100)}%${L.layers.length > 1 ? ` · ${L.i + 1} of ${L.layers.length}` : ''}` : '';
    if (st !== hudCache) { hudCache = st; $('jobStatus').textContent = st; }
    $('doneBtn').hidden = lf < 0.85;
    return;
  }
  const status = mode === 'play'
    ? `${Math.floor(frac * 100)}% painted · ${done} of ${cov.segs.length} lines`
    : 'All lines painted';
  if (status !== hudCache) { hudCache = status; $('jobStatus').textContent = status; }
  $('doneBtn').hidden = !(mode === 'play' && S.phase === 'lines' && frac >= 0.85);
}

function setSpray(on) {
  if (!S || mode !== 'play') return;
  S.spray = on;
  $('sprayBtn').setAttribute('aria-pressed', String(on));
  $('sprayLabel').textContent = on ? 'Spray on' : 'Spray off';
  sfx.click();
}

function starRow(n) {
  return [1, 2, 3].map((i) => `<span class="${i <= n ? '' : 'off'}">★</span>`).join('');
}

function showUi() {
  $('menu').hidden = mode !== 'menu';
  $('hud').hidden = mode === 'menu';
  const picking = mode === 'play' && S.phase === 'pick';
  $('controls').hidden = mode !== 'play' || picking;
  $('logoPick').hidden = !picking;
  $('steadyBtn').hidden = !!S && S.phase === 'logo';
  $('mini').hidden = mode !== 'play' || picking;
  $('result').hidden = true;
}

function renderMenu() {
  const svgFor = (job) => {
    const f = buildField(job), p = 4, s = 66 / (f.L + 2 * p);
    const lines = f.segs.map((g) => `<line x1="${(g.x0 + p) * s}" y1="${(g.y0 + p) * s}" x2="${(g.x1 + p) * s}" y2="${(g.y1 + p) * s}"/>`).join('');
    return `<svg viewBox="0 0 66 ${((f.W + 2 * p) * s).toFixed(1)}" aria-hidden="true"><g stroke="#f6f7f1" stroke-width="1">${lines}</g></svg>`;
  };
  const resume = paused
    ? `<button class="jobbtn resume" data-resume="1">${svgFor(paused.job)}<span><b>Resume ${paused.job.name.toLowerCase()}</b><small>${Math.floor(paused.cov.fraction * 100)}% painted</small></span><span></span></button>`
    : '';
  $('jobs').innerHTML = resume + JOBS.map((job) => {
    const ft = Math.round(lineFeet(buildField(job).segs) / 10) * 10;
    const mins = Math.max(2, Math.round(ft / VMAX / 60 * 1.4));
    const b = best[job.id] || 0;
    return `<button class="jobbtn" data-job="${job.id}">${svgFor(job)}<span><b>${job.name}</b><small>${job.blurb} ${ft.toLocaleString()} ft of line and a midfield logo, about ${mins + 2} minutes.</small></span><span class="best" aria-label="${b ? `Best: ${b} of 3 stars` : 'Not painted yet'}">${b ? starRow(b) : ''}</span></button>`;
  }).join('');
}

function goMenu() {
  if (mode === 'play') { S.spray = false; paused = S; }
  mode = 'menu';
  pointer = null;
  keys.clear();
  sfx.spray(0); sfx.rolling(0); sfx.crowd(0); sfx.setBirds(true);
  makeBackdrop();
  renderMenu();
  showUi();
}

function start(state) {
  S = state;
  mode = 'play';
  cam.user = 1;
  cam.x = S.cart.x; cam.y = S.cart.y; cam.z = playZoom();
  sfx.setBirds(true);
  $('jobName').textContent = S.job.name;
  sizeMini();
  showUi();
  setSpray(S.spray);
  hudCache = '';
  updateHud();
  if (S.phase === 'pick') renderPicker();
  else if (!S.cov.count) toast('Turn the spray on and push. The near sideline is straight ahead.');
}

function showResult() {
  const r = S.result;
  const titles = ['', "It'll do. Nobody's looking at the 30.", 'Looks sharp under the lights.', 'Picture perfect.'];
  $('resTitle').textContent = titles[r.stars];
  $('stars').innerHTML = starRow(r.stars);
  $('stars').setAttribute('aria-label', `${r.stars} of 3 stars`);
  const stats = [
    [`${Math.floor(r.coverage * 100)}%`, 'Lines covered'],
    [`${Math.round(r.neatness * 100)}%`, 'Straightness'],
    [`${Math.round(r.stray)} ft`, 'Stray paint'],
    r.logo == null ? ['None', 'Logo'] : [`${Math.floor(r.logo * 100)}%`, `${r.logoName} logo`],
  ];
  $('resStats').innerHTML = stats.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  $('result').hidden = false;
  $('againBtn').focus({ preventScroll: true });
}

/* ---------- input ---------- */

function setSteady(on) {
  steady = on;
  store.set('steady', on);
  $('steadyBtn').setAttribute('aria-pressed', String(on));
}

function setMute(m) {
  muted = m;
  store.set('muted', m);
  sfx.setMuted(m);
  $('muteBtn').setAttribute('aria-pressed', String(!m));
  $('muteBtn').setAttribute('aria-label', m ? 'Sound off' : 'Sound on');
}

addEventListener('pointerdown', () => sfx.init(), true);
addEventListener('keydown', () => sfx.init(), true);

cv.addEventListener('pointerdown', (e) => {
  if (mode === 'done') { if ($('result').hidden) showResult(); return; }
  if (mode !== 'play') return;
  pointer = { id: e.pointerId, sx: e.clientX, sy: e.clientY };
  try { cv.setPointerCapture(e.pointerId); } catch { /* ignore */ }
});
cv.addEventListener('pointermove', (e) => {
  if (pointer && e.pointerId === pointer.id) { pointer.sx = e.clientX; pointer.sy = e.clientY; }
});
const lift = (e) => { if (pointer && e.pointerId === pointer.id) pointer = null; };
cv.addEventListener('pointerup', lift);
cv.addEventListener('pointercancel', lift);
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (mode === 'play') cam.user = clamp(cam.user * Math.exp(-e.deltaY * 0.0015), 0.55, 1.8);
}, { passive: false });

addEventListener('keydown', (e) => {
  if (mode !== 'play') return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) setSpray(!S.spray); return; }
  if (e.code === 'Escape') { goMenu(); return; }
  if (e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); pointer = null; });

$('sprayBtn').addEventListener('click', () => setSpray(!S.spray));
$('steadyBtn').addEventListener('click', () => { setSteady(!steady); toast(steady ? 'Steady hands on: the cart settles onto a line once you are close.' : 'Steady hands off: every wobble is yours.'); });
$('muteBtn').addEventListener('click', () => setMute(!muted));
$('menuBtn').addEventListener('click', goMenu);
$('doneBtn').addEventListener('click', () => {
  if (mode !== 'play') return;
  if (S.phase === 'lines') enterPick(); else if (S.phase === 'logo') startFinale();
});
$('logoList').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && mode === 'play' && S.phase === 'pick') chooseLogo(b.dataset.logo);
});
$('skipLogo').addEventListener('click', () => mode === 'play' && S.phase === 'pick' && chooseLogo(null));
$('againBtn').addEventListener('click', goMenu);
$('admireBtn').addEventListener('click', () => { $('result').hidden = true; toast('Tap the field when you are ready to move on.'); });
$('jobs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  sfx.init();
  if (b.dataset.resume) { const s = paused; paused = null; start(s); return; }
  start(newState(JOBS.find((j) => j.id === b.dataset.job)));
});

document.addEventListener('visibilitychange', () => sfx.pause(document.hidden));
addEventListener('resize', resize);

/* ---------- loop ---------- */

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// A tiny hook for automated checks: paint the rest of the current field.
window.fieldPainter = {
  place(x, y, h = 0) { if (S) Object.assign(S.cart, { x, y, h }); },
  finish() {
    if (mode !== 'play') return;
    if (S.phase === 'lines') for (const s of S.cov.segs) if (!S.cov.segDone(s)) prepaint(s);
    if (S.phase !== 'logo') return;
    const l = S.logo.layers[S.logo.i], g = l.pg;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(l.mask, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = l.color;
    g.fillRect(0, 0, S.logo.px, S.logo.px);
    g.globalCompositeOperation = 'source-over';
    l.cov.fillAll();
  },
};

setSteady(steady);
setMute(muted);
resize();
goMenu();
requestAnimationFrame(frame);
