import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, normalizePhase, normalizeTimer } from "../src/lib/pomodoroState.js";

const now = 1_000_000;

test("defaults use the work/break phase vocabulary", () => {
  assert.equal(DEFAULTS.phase, "work");
  assert.equal(normalizePhase("focus"), "work");
  assert.equal(normalizePhase("break"), "break");
  assert.equal(normalizePhase("work"), "work");
});

test("legacy stored focus phase reads back as work", () => {
  const out = normalizeTimer({ workM: 50, breakM: 5, phase: "focus", fRunning: false }, now);
  assert.equal(out.phase, "work");
  assert.equal(out.workM, 50);
});

test("a live running session keeps its deadline", () => {
  const out = normalizeTimer({ phase: "work", fRunning: true, fEndAt: now + 5000, pomodoros: 1 }, now);
  assert.equal(out.phase, "work");
  assert.equal(out.fRunning, true);
  assert.equal(out.fEndAt, now + 5000);
  assert.equal(out.pomodoros, 1);
});

test("an expired running session comes back finished with no timer running", () => {
  const out = normalizeTimer({ phase: "work", fRunning: true, fEndAt: now - 1, pomodoros: 0 }, now);
  assert.equal(out.phase, "break");
  assert.equal(out.fRunning, false);
  assert.equal(out.fEndAt, null);
  assert.equal(out.pomodoros, 1);
});

test("running without a deadline is cleared", () => {
  const out = normalizeTimer(
    { phase: "break", fRunning: true, fEndAt: null, tRunning: true, tEndAt: "not-a-date" },
    now,
  );
  assert.equal(out.phase, "work");
  assert.equal(out.fRunning, false);
  assert.equal(out.tRunning, false);
  assert.equal(out.tEndAt, null);
});

test("empty input returns safe defaults", () => {
  assert.deepEqual(normalizeTimer(null, now), DEFAULTS);
});
