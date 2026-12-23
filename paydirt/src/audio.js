// Every sound is synthesized, so there are no files to load.
let ctx = null;
let on = true;

export function setSound(v) { on = v; }

/** Browsers only allow sound after a tap or key press, so call this from one. */
export function wake() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

function tone(freq, at, len, { type = 'square', vol = 0.06, to = freq } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + len);
}

function noise(at, len, { freq = 800, vol = 0.2, rise = 0.01 } = {}) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  const t = ctx.currentTime + at;
  src.buffer = buf;
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 0.6;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + rise);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

const play = (fn) => () => { if (on && ctx) fn(); };

export const sfx = {
  tackle: play(() => {
    noise(0, 0.18, { freq: 240, vol: 0.7 });
    tone(130, 0, 0.2, { type: 'sine', vol: 0.4, to: 45 });
    for (let i = 0; i < 6; i++) tone(i % 2 ? 2300 : 2150, 0.3 + i * 0.04, 0.05, { vol: 0.025 });
  }),
  touchdown: play(() => {
    [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.11, i === 3 ? 0.5 : 0.14, { type: 'triangle', vol: 0.16 }));
    noise(0, 1.7, { freq: 1100, vol: 0.16, rise: 0.3 });
  }),
  lunge: play(() => noise(0, 0.16, { freq: 500, vol: 0.14, rise: 0.08 })),
  over: play(() => [330, 294, 247, 196].forEach((f, i) => tone(f, i * 0.2, 0.26, { type: 'triangle', vol: 0.14 }))),
};
