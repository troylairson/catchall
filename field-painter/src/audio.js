// All sounds are synthesized with Web Audio: a breeze, birds, the spray hiss,
// the cart rolling, and the stadium lights and crowd at the end.
let ac = null, out = null, hiss = null, roll = null, crowdG = null;
let muted = false, birds = true;

function noise(brown) {
  const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return b;
}

function loop(buf, type, freq, q) {
  const s = ac.createBufferSource();
  s.buffer = buf; s.loop = true;
  const f = ac.createBiquadFilter();
  f.type = type; f.frequency.value = freq;
  if (q) f.Q.value = q;
  const g = ac.createGain();
  g.gain.value = 0;
  s.connect(f).connect(g).connect(out);
  s.start();
  return g;
}

function chirp() {
  if (!ac || muted || !birds || ac.state !== 'running') return;
  const t = ac.currentTime, n = 2 + ((Math.random() * 3) | 0), base = 2300 + Math.random() * 1500;
  for (let i = 0; i < n; i++) {
    const o = ac.createOscillator(), g = ac.createGain(), s = t + i * 0.14;
    o.frequency.setValueAtTime(base, s);
    o.frequency.exponentialRampToValueAtTime(base * 1.35, s + 0.08);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.02, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.1);
    o.connect(g).connect(out);
    o.start(s); o.stop(s + 0.12);
  }
}

// Call from a user gesture: browsers only start audio after a tap or key.
export function init() {
  try {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.9;
    out.connect(ac.destination);
    const white = noise(false), brown = noise(true);
    loop(brown, 'lowpass', 420).gain.value = 0.05;
    hiss = loop(white, 'bandpass', 3800, 0.9);
    roll = loop(brown, 'lowpass', 170);
    crowdG = loop(brown, 'bandpass', 650, 0.5);
    const next = () => setTimeout(() => { chirp(); next(); }, 3000 + Math.random() * 7000);
    next();
  } catch { ac = null; }
}

const glide = (g, v, tc = 0.08) => { if (ac && g) g.gain.setTargetAtTime(v, ac.currentTime, tc); };
export const spray = (v) => glide(hiss, v * 0.045);
export const rolling = (v) => glide(roll, v * 0.14);
export const crowd = (v) => glide(crowdG, v * 0.1, 1.2);
export const setBirds = (on) => { birds = on; };

export function setMuted(m) {
  muted = m;
  if (ac) out.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.05);
}

export function pause(p) {
  if (!ac) return;
  if (p) ac.suspend(); else ac.resume();
}

function tone(freq, dur, vol, type = 'sine', when = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.05);
}

export const click = () => tone(1300, 0.05, 0.03, 'triangle');
export const chime = () => { tone(784, 0.6, 0.05); tone(1175, 0.7, 0.035, 'sine', 0.1); };
export const clunk = () => { tone(68, 0.4, 0.2); tone(136, 0.15, 0.05, 'square'); };
export const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.1, 0.04, 'triangle', i * 0.14));
