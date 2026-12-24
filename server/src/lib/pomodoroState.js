// Pure normalisation for the server copy of the focus timer. Kept in sync with
// src/lib/pomodoroState.js on the client: "work"/"break" only, and an expired
// running session comes back finished (idle, phase flipped) instead of stuck.

export const DEFAULTS = {
  workM: 25, breakM: 5, soundId: "mix", phase: "work", pomodoros: 0,
  repeat: true, mode: "focus", fRunning: false, fEndAt: null, fHold: 0,
  tH: 0, tM: 0, tS: 0, tRunning: false, tEndAt: null, tHold: 0,
};

export const MODES = ["focus", "timer"];

export function normalizePhase(p) {
  return p === "break" ? "break" : "work";
}

function toMs(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
}

export function normalizeTimer(raw, now = Date.now()) {
  const s = raw || {};
  const phase = normalizePhase(s.phase);
  const fEnd = toMs(s.fEndAt);
  const focusLive = !!s.fRunning && fEnd != null && fEnd > now;
  const focusExpired = !!s.fRunning && !focusLive;
  const tEnd = toMs(s.tEndAt);
  const timerLive = !!s.tRunning && tEnd != null && tEnd > now;
  return {
    workM: Number(s.workM) || DEFAULTS.workM,
    breakM: Number(s.breakM) || DEFAULTS.breakM,
    soundId: typeof s.soundId === "string" && s.soundId ? s.soundId : DEFAULTS.soundId,
    phase: focusExpired ? (phase === "work" ? "break" : "work") : phase,
    pomodoros: (Number(s.pomodoros) || 0) + (focusExpired && phase === "work" ? 1 : 0),
    repeat: s.repeat !== false,
    mode: MODES.includes(s.mode) ? s.mode : DEFAULTS.mode,
    fRunning: focusLive,
    fEndAt: focusLive ? fEnd : null,
    fHold: Math.max(0, Number(s.fHold) || 0),
    tH: Math.max(0, Number(s.tH) || 0),
    tM: Math.max(0, Number(s.tM) || 0),
    tS: Math.max(0, Number(s.tS) || 0),
    tRunning: timerLive,
    tEndAt: timerLive ? tEnd : null,
    tHold: Math.max(0, Number(s.tHold) || 0),
  };
}
