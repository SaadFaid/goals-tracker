// Pure focus-timer state normalisation shared by the timer UI and its tests.
// Phase is always "work" or "break" ("work" is the deep-work session; older
// builds/server rows stored it as "focus", which broke every finish check).

import { SOUNDS } from "./pomodoroAudio";

export const DEFAULT_STATE = {
  workM: 25, breakM: 5, soundId: "mix", phase: "work", pomodoros: 0, repeat: true,
  mode: "focus", fRunning: false, fEndAt: null, fHold: 0, tH: 0, tM: 10, tS: 0,
  tRunning: false, tEndAt: null, tHold: 0,
};

export function normalizePhase(p) {
  return p === "break" ? "break" : "work";
}

export function nextPhase(p) {
  return normalizePhase(p) === "work" ? "break" : "work";
}

/** Alert raised when a focus/rest session finishes. */
export function focusAlert(justEnded) {
  return normalizePhase(justEnded) === "work"
    ? { kind: "work", label: "Deep work done — time to rest" }
    : { kind: "break", label: "Rest over — back to deep work" };
}

/**
 * Normalise a stored timer blob. A session that ended while the page was closed
 * (running flag set, deadline missing or in the past) is treated as finished:
 * the phase flips, a completed work block counts, and nothing starts running.
 */
export function normalizeTimerState(s, now = Date.now()) {
  if (!s || typeof s !== "object") return { ...DEFAULT_STATE };
  const phase = normalizePhase(s.phase);
  const fEnd = Number(s.fEndAt);
  const focusLive = !!s.fRunning && Number.isFinite(fEnd) && fEnd > now;
  const focusExpired = !!s.fRunning && !focusLive;
  const tEnd = Number(s.tEndAt);
  const timerLive = !!s.tRunning && Number.isFinite(tEnd) && tEnd > now;
  return {
    workM: Number(s.workM) || DEFAULT_STATE.workM,
    breakM: Number(s.breakM) || DEFAULT_STATE.breakM,
    soundId: SOUNDS.some((x) => x.id === s.soundId) ? s.soundId : DEFAULT_STATE.soundId,
    phase: focusExpired ? nextPhase(phase) : phase,
    pomodoros: (Number(s.pomodoros) || 0) + (focusExpired && phase === "work" ? 1 : 0),
    repeat: s.repeat !== false,
    mode: s.mode === "timer" ? "timer" : "focus",
    fRunning: focusLive,
    fEndAt: focusLive ? fEnd : null,
    fHold: Math.max(0, Number(s.fHold) || 0),
    tH: Math.max(0, Math.min(99, Number(s.tH) || 0)),
    tM: Math.max(0, Math.min(59, Number(s.tM) || 0)),
    tS: Math.max(0, Math.min(59, Number(s.tS) || 0)),
    tRunning: timerLive,
    tEndAt: timerLive ? tEnd : null,
    tHold: Math.max(0, Number(s.tHold) || 0),
  };
}
