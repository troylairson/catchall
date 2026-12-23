// The rules: no drawing, no DOM. Units are field units; y = 0 is the top of the
// screen (the end zone you're running to).

export const W = 360;
export const ZONE = 64; // end zone depth
export const H = 1200 + ZONE * 2; // about twice what fits on screen
export const GOAL = ZONE; // y of the goal line you're running to
export const YARD = (H - ZONE * 2) / 100;
export const DOWNS = 4;

export const PLAYER_R = 9;
export const PLAYER_SPEED = 155;
export const START = { x: W / 2, y: H - ZONE / 2 };

// Collision radius of each kind of defender.
export const RADIUS = { slider: 11, shadow: 11, lunger: 11 };

export const LUNGE = { range: 78, windup: 0.32, speed: 230, reach: 88, down: 1.5 };
// How far ahead of him each kind picks you up, measured down the field.
const SIGHT = { slider: 105, shadow: 150, lunger: 150 };
const EDGE = 14;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Where a slider's patrol puts him at time t: back and forth between a and b at constant speed. */
export function sliderX(d, t) {
  const span = d.b - d.a;
  const p = (((d.phase + t * d.speed) % (span * 2)) + span * 2) % (span * 2);
  return p < span ? d.a + p : d.b - (p - span);
}

export function sliderDir(d, t) {
  const span = d.b - d.a;
  return (d.phase + t * d.speed) % (span * 2) < span ? 1 : -1;
}

/** A fresh play. The slider clock can carry over from the previous down. */
export function newPlay(level, t = 0) {
  return {
    t,
    player: { ...START },
    defs: level.defs.map((d) => ({
      ...d,
      x: d.kind === 'slider' ? sliderX(d, t) : d.x,
      dir: d.kind === 'slider' ? sliderDir(d, t) : 0,
      homeX: d.x,
      mode: 'idle',
      timer: 0,
    })),
    result: null, // 'tackle' | 'touchdown'
    tackler: -1,
  };
}

/** Slide toward x at a given speed, staying in his own part of the field. */
function slideTo(d, x, speed, dt) {
  const move = speed * dt;
  d.x = clamp(d.x + clamp(x - d.x, -move, move), d.a ?? 20, d.b ?? W - 20);
}

function stepDefender(d, p, dt) {
  // Everyone mirrors you left and right, but only while you're in front of him.
  const ahead = p.y - d.y;
  const sees = ahead > -8 && ahead < SIGHT[d.kind];
  if (d.kind === 'slider') {
    if (sees) {
      slideTo(d, p.x, d.chase, dt);
    } else {
      d.x += d.dir * d.speed * dt;
      if (d.x >= d.b) { d.x = d.b; d.dir = -1; }
      if (d.x <= d.a) { d.x = d.a; d.dir = 1; }
    }
  } else if (d.kind === 'shadow') {
    slideTo(d, sees ? p.x : ahead > 0 ? d.homeX : d.x, d.speed, dt);
  } else if (d.kind === 'lunger') {
    if (d.mode === 'idle') {
      if (sees) slideTo(d, p.x, d.speed, dt);
      if (Math.hypot(p.x - d.x, p.y - d.y) < LUNGE.range) {
        d.mode = 'windup';
        d.timer = LUNGE.windup;
      }
    } else if (d.mode === 'windup') {
      d.timer -= dt;
      if (d.timer <= 0) {
        // Commits to where you are right now, so a late cut beats him.
        const a = Math.atan2(p.y - d.y, p.x - d.x);
        d.vx = Math.cos(a) * LUNGE.speed;
        d.vy = Math.sin(a) * LUNGE.speed;
        d.mode = 'dive';
        d.timer = LUNGE.reach / LUNGE.speed;
      }
    } else if (d.mode === 'dive') {
      d.x = clamp(d.x + d.vx * dt, 14, W - 14);
      d.y = clamp(d.y + d.vy * dt, ZONE + 14, H - ZONE - 14);
      d.timer -= dt;
      if (d.timer <= 0) {
        d.mode = 'down';
        d.timer = LUNGE.down;
      }
    } else {
      d.timer -= dt;
      if (d.timer <= 0) d.mode = 'idle';
    }
  }
}

/** Advance by dt seconds. (dx, dy) is the stick; anything non-zero is full speed. */
export function step(s, dx, dy, dt, margin = 0) {
  if (s.result) return s;
  s.t += dt;
  const p = s.player;
  const len = Math.hypot(dx, dy);
  if (len > 0) {
    p.x = clamp(p.x + (dx / len) * PLAYER_SPEED * dt, EDGE, W - EDGE);
    p.y = clamp(p.y + (dy / len) * PLAYER_SPEED * dt, 0, H - EDGE);
  }
  for (let i = 0; i < s.defs.length; i++) {
    const d = s.defs[i];
    stepDefender(d, p, dt);
    if (d.mode === 'down') continue; // on the turf: run right past him
    const r = RADIUS[d.kind] + PLAYER_R + margin;
    if ((p.x - d.x) ** 2 + (p.y - d.y) ** 2 < r * r) {
      s.result = 'tackle';
      s.tackler = i;
      return s;
    }
  }
  if (p.y - 8 <= GOAL) s.result = 'touchdown';
  return s;
}

export const yardsToGo = (y) => clamp(Math.round((y - GOAL) / YARD), 1, 100);

export function spotText(y) {
  const yd = yardsToGo(y);
  if (yd >= 100) return 'in your own end zone';
  if (yd === 50) return 'at midfield';
  return yd > 50 ? `at your own ${100 - yd}` : `at the ${yd}`;
}

const D = Math.SQRT1_2;
const MOVES = [[0, -1], [-D, -D], [D, -D], [-1, 0], [1, 0], [0, 0], [0, 1]];

/**
 * Searches for a winning run by playing the real rules forward, most promising
 * run first, keeping one state per patch of grass per beat. `margin` widens
 * every tackler and `beat` is how long each move is held, so a "yes" means a
 * person has room for error. Returns the moves, or null if none was found.
 */
export function solve(level, { margin = 3, beat = 0.2, maxTime = 20 } = {}) {
  const sub = 4;
  const maxBeats = Math.round(maxTime / beat);
  const copy = (s) => ({ ...s, player: { ...s.player }, defs: s.defs.map((d) => ({ ...d })) });
  const seen = new Set();
  // Buckets by the earliest beat this run could possibly score on.
  const queue = [];
  const push = (node) => {
    const left = Math.max(0, node.s.player.y - 8 - GOAL) / (PLAYER_SPEED * beat);
    const f = Math.ceil(node.beats + left - 1e-6);
    if (f <= maxBeats) (queue[f] ||= []).push(node);
  };
  push({ s: newPlay(level), beats: 0, prev: null, move: null });
  for (let f = 0; f <= maxBeats; f++) {
    while (queue[f]?.length) {
      const node = queue[f].pop();
      for (const move of MOVES) {
        const s = copy(node.s);
        for (let i = 0; i < sub && !s.result; i++) step(s, move[0], move[1], beat / sub, margin);
        const here = { s, beats: node.beats + 1, prev: node, move };
        if (s.result === 'touchdown') {
          const path = [];
          for (let n = here; n.prev; n = n.prev) path.push(n.move);
          return path.reverse();
        }
        if (s.result) continue;
        const key = (here.beats * 100 + ((s.player.x / 20) | 0)) * 100 + ((s.player.y / 20) | 0);
        if (seen.has(key)) continue;
        seen.add(key);
        push(here);
      }
    }
  }
  return null;
}

/** Share of dumb runs (pick a lane, wait a bit, hold up) that score. */
export function straightRunRate(level) {
  let wins = 0;
  let runs = 0;
  for (let lane = 0; lane < 9; lane++) {
    for (let wait = 0; wait < 4; wait++) {
      const s = newPlay(level, wait * 0.7);
      s.player.x = 20 + lane * 40;
      while (!s.result) step(s, 0, -1, 1 / 30);
      runs++;
      if (s.result === 'touchdown') wins++;
    }
  }
  return wins / runs;
}
