import { W, H, DOWNS, newPlay, step, spotText } from './engine.js';
import { makeLevel, FIRST } from './levels.js';
import { drawField, drawPlay, drawStick, shout } from './draw.js';
import { setSound, sfx, wake } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const c = canvas.getContext('2d');
const turf = document.createElement('canvas');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const DT = 1 / 120;
const VIEW = 540; // how much field a wide window shows, top to bottom
const PAD = 8; // grass past each end line

// ---- What's kept between visits (on this device only)
const KEY = 'paydirt';
const save = { level: 1, score: 0, best: 0, sound: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* start fresh */ }
if (!Number.isInteger(save.level) || save.level < 1) save.level = 1;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };

// ---- Game state
let mode = 'menu'; // menu | live | tackled | scored
let level = makeLevel(save.level);
let play = newPlay(level);
let down = 1;
let since = 0; // seconds in the current mode
let points = 0;
let face = 0;
let moving = false;
let confetti = [];

const ordinal = (n) => ['1st', '2nd', '3rd', '4th'][n - 1];

const TIPS = {
  [FIRST.slider]: 'Navy stands still. White slides side to side.',
  2: 'Defenders keep moving while you wait. Time it.',
  [FIRST.shadow]: 'New: purple mirrors you. Fake wide, then cut back.',
  [FIRST.lunger]: 'New: orange dives if you enter his ring. Sidestep him.',
};

function setBoard(note) {
  $('level').textContent = save.level;
  $('down').textContent = ordinal(down);
  $('score').textContent = save.score;
  $('best').textContent = save.best;
  $('tip').textContent = note ?? TIPS[save.level] ?? (down === DOWNS ? 'Last down. Make it count.' : 'Score on 1st down for a 2-point bonus.');
}

function setMode(m) { mode = m; since = 0; }

function startLevel(n) {
  if (level.n !== n) level = makeLevel(n);
  save.level = n;
  down = 1;
  play = newPlay(level);
  face = 0;
  confetti = [];
  setBoard();
  setMode('live');
}

function card(title, text, help, primary, secondary) {
  $('cardTitle').textContent = title;
  $('cardText').textContent = text;
  $('cardHelp').textContent = help;
  $('cardHelp').hidden = !help;
  $('primary').textContent = primary;
  $('secondary').hidden = !secondary;
  $('card').hidden = false;
  $('primary').focus({ preventScroll: true });
}

function begin(n, score) {
  wake();
  $('card').hidden = true;
  document.activeElement?.blur();
  release();
  save.score = score;
  startLevel(n);
  keep();
}

$('primary').onclick = () => begin(save.level, save.score);
$('secondary').onclick = () => begin(1, 0);

function finishPlay() {
  if (play.result === 'touchdown') {
    points = down === 1 ? 8 : 6;
    save.score += points;
    save.best = Math.max(save.best, save.score);
    sfx.touchdown();
    navigator.vibrate?.([30, 50, 30, 50, 80]);
    if (!calm.matches) {
      confetti = Array.from({ length: 90 }, () => ({
        x: play.player.x, y: play.player.y,
        vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 120 + 60 + Math.random() * 260,
        r: Math.random() * 6, color: ['#ffc83d', '#c8322b', '#fdfaf0'][(Math.random() * 3) | 0],
      }));
    }
    setMode('scored');
    setBoard(down === 1 ? 'First-down score. 6 plus a 2-point bonus.' : `Scored on ${ordinal(down)} down. 6 points.`);
    // Saved now, so closing the page mid-celebration still counts.
    try { localStorage.setItem(KEY, JSON.stringify({ ...save, level: save.level + 1 })); } catch { /* private mode */ }
  } else {
    sfx.tackle();
    navigator.vibrate?.(60);
    setMode('tackled');
  }
}

function afterPlay() {
  release();
  if (mode === 'scored') {
    startLevel(save.level + 1);
  } else if (down < DOWNS) {
    down++;
    play = newPlay(level, play.t);
    face = 0;
    setBoard();
    setMode('live');
  } else {
    const final = save.score;
    save.score = 0;
    keep();
    sfx.over();
    setMode('menu');
    card('Turnover on downs', `You finished with ${final} point${final === 1 ? '' : 's'} on level ${save.level}. Your best is ${save.best}.`, '',
      `Retry level ${save.level}`, save.level > 1);
  }
}

// ---- Controls
const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
const held = new Set();
let stick = null;

function release() { held.clear(); stick = null; }

addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) $('mute').click();
  if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  // Auto-repeat doesn't count: each down waits for a fresh press.
  if (!e.repeat) held.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', release);
document.addEventListener('visibilitychange', release);

canvas.addEventListener('pointerdown', (e) => {
  if (stick || mode === 'menu') return;
  wake();
  try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
  stick = { id: e.pointerId, ax: e.offsetX, ay: e.offsetY, x: e.offsetX, y: e.offsetY };
});
canvas.addEventListener('pointermove', (e) => {
  if (stick?.id !== e.pointerId) return;
  stick.x = e.offsetX;
  stick.y = e.offsetY;
  // The base trails your thumb, so reversing direction is always a short move.
  const dx = stick.x - stick.ax;
  const dy = stick.y - stick.ay;
  const far = Math.hypot(dx, dy) - 34;
  if (far > 0) {
    const a = Math.atan2(dy, dx);
    stick.ax += Math.cos(a) * far;
    stick.ay += Math.sin(a) * far;
  }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, (e) => { if (stick?.id === e.pointerId) stick = null; });
}

function steer() {
  let x = 0;
  let y = 0;
  for (const k of held) { x += KEYS[k][0]; y += KEYS[k][1]; }
  if (!x && !y && stick) {
    x = stick.x - stick.ax;
    y = stick.y - stick.ay;
    if (Math.hypot(x, y) < 7) x = y = 0;
  }
  return [x, y];
}

$('mute').onclick = () => {
  save.sound = !save.sound;
  showSound();
  if (mode === 'menu') keep();
  else try { const old = JSON.parse(localStorage.getItem(KEY)) || save; localStorage.setItem(KEY, JSON.stringify({ ...old, sound: save.sound })); } catch { /* private mode */ }
  $('mute').blur();
};
function showSound() {
  setSound(save.sound);
  $('mute').setAttribute('aria-pressed', save.sound);
}

// ---- Drawing
let scale = 1;
let ratio = 1;
let ox = 0;
let viewH = VIEW;
let cam = null; // field y at the top of the screen; null means jump there

function resize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  ratio = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  scale = Math.min(w / (W + 20), h / VIEW);
  ox = (w - W * scale) / 2;
  viewH = h / scale;
  cam = null;
  // The whole field is painted once, then scrolled. Phones cap canvas size.
  const long = (H + PAD * 2) * scale;
  const fine = Math.min(ratio, Math.sqrt(12e6 / (w * long)));
  turf.width = Math.round(w * fine);
  turf.height = Math.round(long * fine);
  const t = turf.getContext('2d');
  t.setTransform(scale * fine, 0, 0, scale * fine, ox * fine, PAD * scale * fine);
  drawField(t, { left: -ox / scale, right: (w - ox) / scale, top: -PAD, bottom: H + PAD });
}

/** Keep the runner low on the screen so most of the view is what's ahead. */
function follow(dt) {
  const want = Math.max(-PAD, Math.min(H + PAD - viewH, play.player.y - viewH * 0.74));
  cam = cam === null || calm.matches ? want : cam + (want - cam) * (1 - Math.exp(-8 * dt));
}
const sizer = new ResizeObserver(resize);
sizer.observe(canvas);
document.fonts?.load('30px Graduate').then(resize, () => {});

function render(now) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(turf, 0, -(cam + PAD) * scale * ratio, canvas.width, (H + PAD * 2) * scale * ratio);
  let shake = 0;
  if (mode === 'tackled' && !calm.matches) shake = Math.max(0, 0.25 - since) * 24;
  c.setTransform(scale * ratio, 0, 0, scale * ratio,
    (ox + Math.sin(now * 90) * shake) * ratio, (-cam * scale + Math.cos(now * 70) * shake) * ratio);
  drawPlay(c, play, { face, moving, since }, now);
  for (const f of confetti) {
    c.fillStyle = f.color;
    c.save();
    c.translate(f.x, f.y);
    c.rotate(f.r);
    c.fillRect(-4, -2.5, 8, 5);
    c.restore();
  }
  if (mode === 'scored') shout(c, 'Touchdown!', `+${points}`, cam + viewH * 0.42, since);
  if (mode === 'tackled') {
    const y = play.player.y;
    shout(c, 'Tackled', spotText(y), y - cam > 190 ? y - 110 : y + 80, since);
  }
  if (stick && mode === 'live') {
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawStick(c, stick);
  }
}

// ---- Loop
let last = 0;
let owed = 0;

function frame(ms) {
  // Long gaps (a hidden tab) don't fast-forward the play.
  const dt = Math.min(0.05, (ms - last) / 1000 || 0);
  last = ms;
  since += dt;
  if (mode === 'live') {
    const [x, y] = steer();
    moving = !!(x || y);
    if (moving) {
      const want = Math.atan2(x, -y);
      const turn = Math.atan2(Math.sin(want - face), Math.cos(want - face));
      face += turn * Math.min(1, dt * 16);
    }
    owed += dt;
    while (owed >= DT && !play.result) {
      owed -= DT;
      const before = play.defs.filter((d) => d.mode === 'dive').length;
      step(play, x, y, DT);
      if (play.defs.filter((d) => d.mode === 'dive').length > before) sfx.lunge();
    }
    if (play.result) { owed = 0; finishPlay(); }
  } else if (mode === 'menu') {
    // The defense warms up behind the card.
    if (!play.result) step(play, 0, 0, dt);
  } else if (since > (mode === 'scored' ? 1.9 : 1.15)) {
    afterPlay();
  }
  for (const f of confetti) {
    f.x += f.vx * dt; f.y += f.vy * dt; f.r += dt * 7;
    f.vx *= 1 - dt * 2; f.vy *= 1 - dt * 1.5;
  }
  if (cam === null && !canvas.clientHeight) { requestAnimationFrame(frame); return; }
  follow(dt);
  render(ms / 1000);
  requestAnimationFrame(frame);
}

showSound();
setBoard();
if (save.level > 1) {
  $('primary').textContent = `Play level ${save.level}`;
  $('secondary').hidden = false;
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.hostname.endsWith('github.io')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
