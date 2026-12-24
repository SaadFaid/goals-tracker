// Calm nature notification sounds and permission helpers for the focus timer.
// Alerts play real public-domain recordings (see public/sounds/CREDITS.md)
// decoded once per session and stopped cleanly when dismissed or replaced.

const DEFAULT_SOUND_ID = "mix";

const SOUND_FILES = {
  mix: "mix.mp3",
  rain: "rain.mp3",
  forest: "forest.mp3",
  stream: "stream.mp3",
};

function soundUrl(id) {
  const base = import.meta.env?.BASE_URL || "/";
  const file = SOUND_FILES[id] || SOUND_FILES[DEFAULT_SOUND_ID];
  return `${base}sounds/${file}`;
}

// Nature sounds backed by real recordings.
export const SOUNDS = [
  { id: "mix", name: "Nature Mix", play: () => playSound("mix") },
  { id: "rain", name: "Rain", play: () => playSound("rain") },
  { id: "forest", name: "Forest & Birds", play: () => playSound("forest") },
  { id: "stream", name: "Stream", play: () => playSound("stream") },
];

export function fireIdle(id) {
  const sound = SOUNDS.find((x) => x.id === id) || SOUNDS[0];
  sound.play();
}

export function hasNotifPerm() {
  return typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted";
}

export function soundIdFrom(s) {
  return SOUNDS.some((x) => x.id === s.soundId) ? s.soundId : DEFAULT_SOUND_ID;
}

let audioCtx = null;
export function getCtx() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") {
    const resumed = audioCtx.resume();
    if (resumed && typeof resumed.catch === "function") resumed.catch(() => {});
  }
  return audioCtx;
}

/* ---------- recording playback ---------- */

let currentSource = null;
let playToken = 0;
const bufferCache = new Map();
const loading = new Map();

// Stop any playing clip and cancel one that is still loading.
export function stopSound() {
  playToken += 1;
  const src = currentSource;
  currentSource = null;
  if (!src) return;
  src.onended = null;
  try {
    src.stop();
  } catch {
    /* already stopped */
  }
  try {
    src.disconnect();
  } catch {
    /* already disconnected */
  }
}

function loadBuffer(ctx, id) {
  if (bufferCache.has(id)) return Promise.resolve(bufferCache.get(id));
  if (!loading.has(id)) {
    const p = fetch(soundUrl(id))
      .then((res) => {
        if (!res.ok) throw new Error(`Sound ${id} failed: ${res.status}`);
        return res.arrayBuffer();
      })
      .then(
        (data) =>
          new Promise((resolve, reject) => {
            ctx.decodeAudioData(data, resolve, reject);
          }),
      )
      .then((buffer) => {
        bufferCache.set(id, buffer);
        loading.delete(id);
        return buffer;
      })
      .catch((err) => {
        loading.delete(id);
        throw err;
      });
    loading.set(id, p);
  }
  return loading.get(id);
}

export function preloadSound(id) {
  const ctx = getCtx();
  if (!ctx) return Promise.resolve(null);
  return loadBuffer(ctx, id).catch(() => null);
}

function playSound(id) {
  const ctx = getCtx();
  if (!ctx) return;
  stopSound();
  const token = playToken;
  loadBuffer(ctx, id)
    .then((buffer) => {
      if (token !== playToken) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.onended = () => {
        if (currentSource === src) {
          currentSource = null;
          try {
            src.disconnect();
          } catch {
            /* already disconnected */
          }
        }
      };
      currentSource = src;
      src.start();
    })
    .catch(() => {
      /* keep the timer silent if the clip cannot load */
    });
}
