// Calm nature notification sounds and permission helpers for the focus timer.
// Every alert is synthesized on the fly with the Web Audio API, so there are
// no audio files to download or host.

const DEFAULT_SOUND_ID = "mix";

// Nature sounds, synthesized with the Web Audio API.
export const SOUNDS = [
  { id: "mix", name: "Nature Mix", play: natureMix },
  { id: "rain", name: "Rain", play: rain },
  { id: "forest", name: "Forest & Birds", play: forest },
  { id: "stream", name: "Stream", play: stream },
];

export function fireIdle(id) {
  const sound = SOUNDS.find((x) => x.id === id) || SOUNDS[0];
  const ctx = getCtx();
  if (ctx && ctx.state === "suspended") ctx.resume();
  sound.play();
}

export function hasNotifPerm() {
  return typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted";
}

export function soundIdFrom(s) {
  return SOUNDS.some((x) => x.id === s.soundId) ? s.soundId : DEFAULT_SOUND_ID;
}

/* ---------- Web Audio nature generators ---------- */

let audioCtx = null;
export function getCtx() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

// Noisy beds are reused across plays so repeated alerts stay cheap.
const noiseCache = new WeakMap();
function getNoise(ctx, kind) {
  let entry = noiseCache.get(ctx);
  if (!entry) {
    entry = {};
    noiseCache.set(ctx, entry);
  }
  if (entry[kind]) return entry[kind];
  const seconds = 6;
  const len = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  if (kind === "white") {
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  } else {
    // Pink noise (Paul Kellet's economy filter): warmer, less hissy.
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  }
  entry[kind] = buffer;
  return buffer;
}

function output(ctx, peak) {
  const g = ctx.createGain();
  g.gain.value = peak;
  g.connect(ctx.destination);
  return g;
}

function connectPanned(ctx, node, out, pan) {
  if (pan && typeof ctx.createStereoPanner === "function") {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(p);
    p.connect(out);
  } else {
    node.connect(out);
  }
}

// Soft fade in, hold, then fade out so nothing ever starts or stops abruptly.
function fadeGain(ctx, out, peak, t, attack, holdEnd, release) {
  const g = ctx.createGain();
  const safePeak = Math.max(0.0005, peak);
  const hold = Math.max(t + attack, holdEnd);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(safePeak, t + attack);
  g.gain.setValueAtTime(safePeak, hold);
  g.gain.exponentialRampToValueAtTime(0.0001, hold + release);
  g.connect(out);
  return g;
}

function noiseBed(ctx, out, opts) {
  const {
    kind = "pink", type = "bandpass", freq = 1000, q = 0.7, gain = 0.1,
    t, dur, attack = 0.35, release = 1.4, shimmer = null,
  } = opts;
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx, kind);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = fadeGain(ctx, out, gain, t, attack, t + dur - release, release);
  src.connect(filter);
  filter.connect(g);
  if (shimmer) {
    // Slow filter movement gives the bed a breathing, natural quality.
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = shimmer.rate;
    const depth = ctx.createGain();
    depth.gain.value = shimmer.depth;
    lfo.connect(depth);
    depth.connect(filter.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.1);
  }
  src.start(t, Math.random() * 4);
  src.stop(t + dur + 0.1);
}

// Short band-passed noise blip: raindrops and little stream bubbles.
function droplet(ctx, out, { t, freq, gain, dur, pan = 0 }) {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx, "white");
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter);
  filter.connect(g);
  connectPanned(ctx, g, out, pan);
  src.start(t, Math.random() * 5);
  src.stop(t + dur + 0.03);
}

// One gentle bird chirp: a rounded sine sweep, like a small songbird.
function chirp(ctx, out, { t, f0, f1, dur, gain, pan = 0 }) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.55);
  osc.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain), t + 0.035);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  connectPanned(ctx, g, out, pan);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function birdPhrase(ctx, out, t, { base, gain, pan = 0, count = 3, gap = 0.13 }) {
  for (let i = 0; i < count; i++) {
    const lift = i % 2 ? 0.94 : 1.12;
    chirp(ctx, out, {
      t: t + i * gap,
      f0: base * (0.9 + Math.random() * 0.12),
      f1: base * lift * 1.2,
      dur: gap * 0.74,
      gain,
      pan,
    });
  }
}

export function rain() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const dur = 4.6;
  const out = output(ctx, 1.6);
  // Steady soft rain hiss over a warm low patter.
  noiseBed(ctx, out, { kind: "white", type: "bandpass", freq: 1900, q: 0.35, gain: 0.16, t, dur, attack: 0.35, release: 1.7, shimmer: { rate: 0.23, depth: 260 } });
  noiseBed(ctx, out, { kind: "pink", type: "lowpass", freq: 520, q: 0.6, gain: 0.24, t, dur, attack: 0.45, release: 1.7 });
  for (let i = 0; i < 16; i++) {
    droplet(ctx, out, {
      t: t + 0.2 + Math.random() * (dur - 2),
      freq: 1700 + Math.random() * 2700,
      gain: 0.012 + Math.random() * 0.026,
      dur: 0.035 + Math.random() * 0.045,
      pan: (Math.random() - 0.5) * 1.3,
    });
  }
}

export function forest() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const dur = 4.8;
  const out = output(ctx, 1.7);
  // Wind in the trees and a soft rustle of leaves.
  noiseBed(ctx, out, { kind: "pink", type: "lowpass", freq: 480, q: 0.5, gain: 0.3, t, dur, attack: 0.45, release: 1.8, shimmer: { rate: 0.18, depth: 140 } });
  noiseBed(ctx, out, { kind: "pink", type: "bandpass", freq: 2600, q: 0.5, gain: 0.07, t, dur, attack: 0.55, release: 1.8, shimmer: { rate: 0.31, depth: 500 } });
  // Sparse, laid-back birdsong from different sides of the stereo field.
  birdPhrase(ctx, out, t + 0.4, { base: 2700, gain: 0.055, pan: -0.35, count: 3, gap: 0.14 });
  birdPhrase(ctx, out, t + 1.7, { base: 3300, gain: 0.045, pan: 0.45, count: 2, gap: 0.16 });
  birdPhrase(ctx, out, t + 2.7, { base: 2500, gain: 0.05, pan: -0.15, count: 4, gap: 0.11 });
}

export function stream() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const dur = 4.6;
  const out = output(ctx, 1.6);
  // Flowing water: gurgling mid band, sparkling top, gentle low body.
  noiseBed(ctx, out, { kind: "pink", type: "bandpass", freq: 780, q: 0.9, gain: 0.3, t, dur, attack: 0.35, release: 1.7, shimmer: { rate: 1.7, depth: 220 } });
  noiseBed(ctx, out, { kind: "white", type: "bandpass", freq: 1700, q: 1.1, gain: 0.07, t, dur, attack: 0.45, release: 1.7, shimmer: { rate: 2.6, depth: 420 } });
  noiseBed(ctx, out, { kind: "pink", type: "lowpass", freq: 260, q: 0.5, gain: 0.25, t, dur, attack: 0.45, release: 1.7 });
  for (let i = 0; i < 12; i++) {
    droplet(ctx, out, {
      t: t + 0.3 + Math.random() * (dur - 2),
      freq: 700 + Math.random() * 900,
      gain: 0.012 + Math.random() * 0.02,
      dur: 0.04 + Math.random() * 0.05,
      pan: (Math.random() - 0.5) * 1.2,
    });
  }
}

export function natureMix() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const dur = 5.2;
  const out = output(ctx, 1.55);
  // Rain in the background.
  noiseBed(ctx, out, { kind: "white", type: "bandpass", freq: 1900, q: 0.35, gain: 0.1, t, dur, attack: 0.35, release: 1.9, shimmer: { rate: 0.22, depth: 240 } });
  noiseBed(ctx, out, { kind: "pink", type: "lowpass", freq: 520, q: 0.6, gain: 0.18, t, dur, attack: 0.45, release: 1.9 });
  // A small stream running through.
  noiseBed(ctx, out, { kind: "pink", type: "bandpass", freq: 820, q: 0.9, gain: 0.22, t, dur, attack: 0.45, release: 1.9, shimmer: { rate: 1.6, depth: 200 } });
  noiseBed(ctx, out, { kind: "white", type: "bandpass", freq: 1800, q: 1.1, gain: 0.05, t, dur, attack: 0.55, release: 1.9, shimmer: { rate: 2.4, depth: 380 } });
  // Scattered drops and a couple of calm birds.
  for (let i = 0; i < 12; i++) {
    droplet(ctx, out, {
      t: t + 0.25 + Math.random() * (dur - 2.2),
      freq: 1500 + Math.random() * 2500,
      gain: 0.01 + Math.random() * 0.022,
      dur: 0.035 + Math.random() * 0.045,
      pan: (Math.random() - 0.5) * 1.3,
    });
  }
  birdPhrase(ctx, out, t + 0.7, { base: 2800, gain: 0.05, pan: 0.35, count: 3, gap: 0.13 });
  birdPhrase(ctx, out, t + 2.5, { base: 2400, gain: 0.045, pan: -0.4, count: 2, gap: 0.15 });
  birdPhrase(ctx, out, t + 3.6, { base: 3100, gain: 0.04, pan: 0.1, count: 2, gap: 0.14 });
}
