// Synthesised sound for Saltbound Atlas: no audio files, just WebAudio
// oscillators shaped into card snaps, harpoon thunks, coin chimes and a slow
// sea pad underneath. Everything is created on the first user gesture.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startSeaPad();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain || 0.15, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain, filterFreq, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 1200;
  const g = ctx.createGain();
  g.gain.value = gain || 0.12;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

function startSeaPad() {
  if (!ctx || padNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const oscs = [110, 164.8, 220].map((f) => {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.connect(filter);
    o.start();
    return o;
  });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
  filter.connect(gain).connect(master);
  padNodes = { oscs, lfo, gain };
}

export const sfx = {
  card() { noiseBurst(0.09, 0.10, 2400); tone(660, 0.08, 'triangle', 0.05, 880); },
  attack() { noiseBurst(0.14, 0.16, 900); tone(180, 0.18, 'sawtooth', 0.10, 60); },
  hit() { tone(140, 0.16, 'square', 0.10, 55); noiseBurst(0.10, 0.12, 500); },
  block() { tone(320, 0.14, 'triangle', 0.12, 210); noiseBurst(0.06, 0.06, 1800); },
  hurt() { tone(220, 0.25, 'sawtooth', 0.12, 90); },
  coin() { tone(1320, 0.10, 'sine', 0.10); tone(1760, 0.16, 'sine', 0.10, null, 0.07); },
  draw() { noiseBurst(0.07, 0.07, 3000); },
  energy() { tone(520, 0.12, 'sine', 0.09, 1040); },
  heal() { tone(523, 0.2, 'sine', 0.08); tone(659, 0.2, 'sine', 0.08, null, 0.1); tone(784, 0.3, 'sine', 0.08, null, 0.2); },
  poison() { tone(340, 0.3, 'sine', 0.08, 170); noiseBurst(0.2, 0.05, 700); },
  death() { tone(392, 0.4, 'triangle', 0.12, 98); noiseBurst(0.35, 0.10, 400, 0.05); },
  turn() { tone(440, 0.12, 'triangle', 0.08); tone(587, 0.16, 'triangle', 0.08, null, 0.09); },
  reward() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.10, null, i * 0.09)); },
  map() { noiseBurst(0.12, 0.06, 1500); tone(392, 0.14, 'sine', 0.06, 523); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, 'triangle', 0.12, null, i * 0.14)); },
  defeat() { [330, 262, 196, 131].forEach((f, i) => tone(f, 0.5, 'triangle', 0.11, null, i * 0.18)); },
  click() { tone(800, 0.05, 'sine', 0.05, 600); },
  error() { tone(160, 0.15, 'square', 0.07, 120); },
};
