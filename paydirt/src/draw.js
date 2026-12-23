// Everything on the canvas. Drawn in field units; main.js sets the scale.
import { W, H, ZONE, YARD, LUNGE } from './engine.js';
import { rng } from './levels.js';

const CHALK = '#fdfaf0';
const RED = '#c8322b';
const FONT = 'Graduate, Rockwell, Georgia, serif';
const TAU = Math.PI * 2;

// The visitors: one uniform per job, so you can read them at a glance.
const KIT = {
  post: { jersey: '#1d3557', trim: '#0f2038', helmet: '#e9eef2', stripe: '#1d3557', size: 1.24 },
  slider: { jersey: '#f4f6f5', trim: '#1d3557', helmet: '#1d3557', stripe: '#f4f6f5', size: 1.05 },
  shadow: { jersey: '#6b3fa0', trim: '#43246b', helmet: '#f2e9ff', stripe: '#6b3fa0', size: 1.05 },
  lunger: { jersey: '#f07f1b', trim: '#8f4206', helmet: '#2b2119', stripe: '#f07f1b', size: 1.05 },
};
const HOME = { jersey: RED, trim: '#ffc83d', helmet: '#ffc83d', stripe: RED, size: 1.08 };

/** Turf, lines, sidelines and crowd. Only redrawn when the window changes size. */
export function drawField(c, view) {
  const { left, right, top, bottom } = view;
  const rand = rng(11);

  // Mown stripes run right off the field.
  const band = YARD * 10;
  for (let i = Math.floor((top - ZONE) / band); ZONE + i * band < bottom; i++) {
    c.fillStyle = i % 2 ? '#3f9142' : '#4a9f4a';
    c.fillRect(left, ZONE + i * band, right - left, band + 1);
  }
  // Out of bounds sits a little darker.
  c.fillStyle = 'rgba(12,52,24,.32)';
  c.fillRect(left, top, -left, bottom - top);
  c.fillRect(W, top, right - W, bottom - top);
  // Grass flecks.
  for (let i = 0; i < 900; i++) {
    c.fillStyle = i % 2 ? 'rgba(255,255,200,.07)' : 'rgba(0,40,10,.09)';
    c.fillRect(rand() * W, rand() * H, 1.4, 4);
  }

  // Stands, when the window is wide enough to see them.
  const colors = ['#c8322b', '#ffc83d', '#fdfaf0', '#c8322b', '#7a4a32', '#e9b08a', '#2d4d7a'];
  for (const side of [-1, 1]) {
    const edge = side < 0 ? -78 : W + 78;
    const far = side < 0 ? left : right;
    if ((far - edge) * side <= 0) continue;
    c.fillStyle = '#26352b';
    c.fillRect(edge, top, far - edge, bottom - top);
    c.fillStyle = '#e4e0d2';
    c.fillRect(edge - (side < 0 ? 0 : 5), top, 5, bottom - top);
    for (let x = edge + side * 14; (far + side * 10 - x) * side > 0; x += side * 15) {
      c.fillStyle = 'rgba(255,255,255,.05)';
      c.fillRect(x + side * 6, top, 1.5, bottom - top);
      for (let y = top + rand() * 12; y < bottom; y += 11.5 + rand() * 3) {
        if (rand() < 0.1) continue;
        c.fillStyle = colors[(rand() * colors.length) | 0];
        c.beginPath(); c.ellipse(x, y, 4, 5, 0, 0, TAU); c.fill();
        c.fillStyle = rand() < 0.5 ? '#e9b08a' : '#6e4530';
        c.beginPath(); c.arc(x - side * 1.5, y, 2.5, 0, TAU); c.fill();
      }
    }
    // Shade, so the crowd doesn't compete with the field.
    c.fillStyle = 'rgba(22,36,27,.6)';
    c.fillRect(edge + side * 5, top, far - edge - side * 5, bottom - top);
  }

  // End zones.
  for (const [y, color] of [[0, RED], [H - ZONE, '#1d3557']]) {
    c.fillStyle = color;
    c.fillRect(0, y, W, ZONE);
    c.save();
    c.beginPath(); c.rect(0, y, W, ZONE); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.08)';
    c.lineWidth = 7;
    for (let x = -ZONE; x < W; x += 20) {
      c.beginPath(); c.moveTo(x, y + ZONE); c.lineTo(x + ZONE, y); c.stroke();
    }
    c.restore();
  }
  c.fillStyle = CHALK;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `30px ${FONT}`;
  c.fillText('P A Y D I R T', W / 2, ZONE / 2 + 2);

  // Yard lines, hashes and numbers.
  c.strokeStyle = 'rgba(253,250,240,.85)';
  for (let yd = 0; yd <= 100; yd += 5) {
    const y = ZONE + yd * YARD;
    c.lineWidth = yd % 100 === 0 ? 3.5 : yd % 10 ? 1 : 1.8;
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
  }
  c.lineWidth = 1.2;
  c.beginPath();
  for (let yd = 1; yd < 100; yd++) {
    if (yd % 5 === 0) continue;
    const y = ZONE + yd * YARD;
    for (const x of [3, W * 0.36, W * 0.62, W - 10]) { c.moveTo(x, y); c.lineTo(x + 7, y); }
  }
  c.stroke();
  c.fillStyle = 'rgba(253,250,240,.8)';
  c.font = `20px ${FONT}`;
  for (let yd = 10; yd < 100; yd += 10) {
    const label = String(yd > 50 ? 100 - yd : yd).split('').join(' ');
    for (const [x, turn] of [[44, 1], [W - 44, -1]]) {
      c.save();
      c.translate(x, ZONE + yd * YARD);
      c.rotate(turn * Math.PI / 2);
      c.fillText(label, 0, 1);
      c.restore();
    }
  }
  c.strokeStyle = CHALK;
  c.lineWidth = 5;
  c.strokeRect(-2.5, -2.5, W + 5, H + 5);
  // Pylons.
  for (const y of [ZONE, H - ZONE]) for (const x of [-3, W + 3]) {
    c.fillStyle = 'rgba(0,30,10,.35)'; c.fillRect(x - 1, y - 1, 7, 7);
    c.fillStyle = '#ff8a1f'; c.fillRect(x - 3.5, y - 3.5, 7, 7);
  }
}

const dot = (c, x, y, rx, ry = rx) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };

/** One player seen from above, facing up before `face` turns him. */
function player(c, x, y, face, kit, { stride = 0, sideways = false, ball = false, arms = 0.5, flat = false } = {}) {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(8,40,16,.38)';
  dot(c, 3, 5, 14 * kit.size, 10 * kit.size);
  c.rotate(face);
  c.scale(kit.size, kit.size);

  // Legs: pants, then shoes.
  const s = Math.sin(stride) * 6;
  for (const side of [-1, 1]) {
    const lx = side * (flat ? 6 : 4.5) + (sideways ? s * 0.6 * side : 0);
    const ly = flat ? 13 : 3 + (sideways ? 0 : s * side);
    c.fillStyle = kit.trim;
    dot(c, lx, ly, 3.4, 6);
    c.fillStyle = '#1b1b1b';
    dot(c, lx, ly + (flat ? 7 : -5 * Math.sign(s * side || 1)), 2.6, 3.4);
  }
  // Arms.
  c.lineCap = 'round';
  c.lineWidth = 4.6;
  const reach = flat ? 13 : 3 + arms * 9;
  for (const side of [-1, 1]) {
    const tuck = ball && side > 0;
    const hx = tuck ? 8 : side * (13 - arms * 2);
    const hy = tuck ? -6 : ball ? s * 0.9 - 2 : -reach;
    c.strokeStyle = kit.jersey;
    c.beginPath(); c.moveTo(side * 10, 0); c.lineTo(side * 13.5, hy * 0.45); c.stroke();
    c.strokeStyle = '#c98d63';
    c.beginPath(); c.moveTo(side * 13.5, hy * 0.45); c.lineTo(hx, hy); c.stroke();
  }
  if (ball) football(c, 10, -5, 0.5);
  // Shoulder pads.
  c.fillStyle = kit.trim;
  c.beginPath(); c.roundRect(-13, -5.5, 26, 12, 6); c.fill();
  c.fillStyle = kit.jersey;
  c.beginPath(); c.roundRect(-10.5, -5.5, 21, 12, 5); c.fill();
  c.fillStyle = 'rgba(255,255,255,.2)';
  c.beginPath(); c.roundRect(-10.5, -5.5, 21, 3.5, 3); c.fill();
  // Helmet.
  c.strokeStyle = '#8d959b';
  c.lineWidth = 1.5;
  c.beginPath(); c.arc(0, -4, 7.6, -Math.PI * 0.8, -Math.PI * 0.2); c.stroke();
  c.fillStyle = kit.helmet;
  dot(c, 0, -2, 6.6);
  c.save();
  c.beginPath(); c.arc(0, -2, 6.6, 0, TAU); c.clip();
  c.fillStyle = kit.stripe;
  c.fillRect(-1.5, -9, 3, 14);
  c.fillStyle = 'rgba(0,0,0,.16)';
  c.fillRect(2.8, -9, 5, 14);
  c.fillStyle = 'rgba(255,255,255,.55)';
  dot(c, -3, -4.500, 1.5, 2);
  c.restore();
  c.restore();
}

export function football(c, x, y, turn, size = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  c.fillStyle = '#7b3f1d';
  c.beginPath(); c.moveTo(0, -6.5); c.quadraticCurveTo(7, 0, 0, 6.5); c.quadraticCurveTo(-7, 0, 0, -6.5); c.fill();
  c.strokeStyle = CHALK;
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(0, -2.6); c.lineTo(0, 2.6); c.stroke();
  c.restore();
}

/** Chalk marks under the players: where sliders travel, how near is too near. */
function marks(c, defs) {
  c.lineWidth = 2;
  for (const d of defs) {
    if (d.kind === 'slider') {
      c.strokeStyle = 'rgba(12,60,24,.35)';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(d.a, d.y + 4); c.lineTo(d.b, d.y + 4); c.stroke();
    } else if (d.kind === 'lunger' && (d.mode === 'idle' || d.mode === 'windup')) {
      const hot = d.mode === 'windup';
      c.fillStyle = hot ? 'rgba(255,120,20,.3)' : 'rgba(255,150,40,.12)';
      c.strokeStyle = hot ? '#fff0c9' : 'rgba(255,225,170,.8)';
      c.lineWidth = hot ? 2.5 : 1.5;
      c.setLineDash(hot ? [] : [6, 6]);
      c.beginPath(); c.arc(d.x, d.y, LUNGE.range, 0, TAU); c.fill(); c.stroke();
      c.setLineDash([]);
    }
  }
}

/** The moving parts. `now` is seconds, only for animation. */
export function drawPlay(c, s, look, now) {
  marks(c, s.defs);
  const p = s.player;
  const order = s.defs.map((d, i) => ({ d, i })).sort((a, b) => a.d.y - b.d.y);
  for (const { d, i } of order) {
    const made = s.result === 'tackle' && s.tackler === i;
    let face = Math.atan2(p.x - d.x, -(p.y - d.y));
    let o = { stride: now * 3 + i, arms: 0.45 + Math.sin(now * 3 + i) * 0.12, sideways: true };
    if (d.kind === 'post') o = { stride: Math.sin(now * 2 + i) * 0.4, arms: 0.8 + Math.sin(now * 2 + i) * 0.1, sideways: true };
    if (d.kind === 'slider') { o.stride = now * 13 + i; face = Math.PI + Math.max(-0.5, Math.min(0.5, (d.x - p.x) / 160)); }
    if (d.kind === 'shadow') { o.stride = now * 11; face = Math.max(-1, Math.min(1, (d.x - p.x) / 80)) + Math.PI; if (d.y > p.y) o.stride = 0; }
    if (d.mode === 'windup') o = { stride: 1.5, arms: 0 };
    if (d.mode === 'dive' || d.mode === 'down') { face = Math.atan2(d.vx, -d.vy); o = { flat: true }; }
    if (made) o = { flat: true };
    player(c, d.x, d.y, face, KIT[d.kind], o);
  }
  // A chalk halo so you never lose the ball carrier in a crowd.
  if (!s.result) {
    c.strokeStyle = 'rgba(255,226,120,.9)';
    c.lineWidth = 2;
    c.beginPath(); c.ellipse(p.x, p.y + 2, 19, 17, 0, 0, TAU); c.stroke();
  }
  if (s.result === 'tackle') {
    player(c, p.x, p.y, look.face + Math.min(1, look.since * 6) * 1.3, HOME, { flat: true });
    const out = Math.min(1, look.since * 2.5);
    football(c, p.x + 26 * out, p.y - 14 * Math.sin(out * Math.PI) + 8, look.since < 0.4 ? look.since * 14 : 5.6, 1.1);
  } else if (s.result === 'touchdown') {
    // Both arms up; ball spiked beside him.
    player(c, p.x, p.y, Math.sin(look.since * 7) * 0.35, HOME, { arms: 1.2, stride: look.since * 12 });
    const b = Math.abs(Math.cos(look.since * 6)) * 22 * Math.exp(-look.since * 1.6);
    football(c, p.x + 26, p.y + 6 - b, look.since * 9 * Math.exp(-look.since), 1.2);
  } else {
    player(c, p.x, p.y, look.face, HOME, { stride: look.moving ? now * 17 : 0, ball: true });
  }
}

/** Big chalk lettering across the field. */
export function shout(c, text, sub, y, age) {
  const k = Math.min(1, age * 7);
  c.save();
  c.translate(W / 2, y);
  c.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
  c.globalAlpha = k;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = '#16241b';
  const line = (t, size, dy, color) => {
    c.font = `${size}px ${FONT}`;
    c.lineWidth = size * 0.28;
    c.strokeText(t, 0, dy, W - 24);
    c.fillStyle = color;
    c.fillText(t, 0, dy, W - 24);
  };
  line(text, 44, 0, CHALK);
  if (sub) line(sub, 20, 38, '#ffc83d');
  c.restore();
}

/** The drag stick, drawn under your thumb. */
export function drawStick(c, k) {
  c.fillStyle = 'rgba(253,250,240,.14)';
  c.strokeStyle = 'rgba(253,250,240,.55)';
  c.lineWidth = 2;
  c.beginPath(); c.arc(k.ax, k.ay, 34, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = 'rgba(253,250,240,.6)';
  c.beginPath(); c.arc(k.x, k.y, 14, 0, TAU); c.fill();
}
