import { describe, expect, it } from "vitest";
import { focusAlert, nextPhase, normalizePhase, normalizeTimerState } from "./pomodoroState";

const now = 1_000_000;

describe("pomodoro phase normalisation", () => {
  it("maps legacy focus phase to work", () => {
    expect(normalizePhase("focus")).toBe("work");
    expect(normalizePhase("work")).toBe("work");
    expect(normalizePhase("break")).toBe("break");
    expect(normalizePhase(undefined)).toBe("work");
  });

  it("flips between work and break", () => {
    expect(nextPhase("work")).toBe("break");
    expect(nextPhase("focus")).toBe("break");
    expect(nextPhase("break")).toBe("work");
  });

  it("labels the end of a work block and the end of a rest", () => {
    expect(focusAlert("work")).toEqual({ kind: "work", label: "Deep work done — time to rest" });
    expect(focusAlert("focus")).toEqual({ kind: "work", label: "Deep work done — time to rest" });
    expect(focusAlert("break")).toEqual({ kind: "break", label: "Rest over — back to deep work" });
  });
});

describe("normalizeTimerState", () => {
  it("keeps a live running focus session", () => {
    const out = normalizeTimerState(
      { workM: 50, breakM: 5, phase: "work", fRunning: true, fEndAt: now + 5000, pomodoros: 2 },
      now,
    );
    expect(out.phase).toBe("work");
    expect(out.fRunning).toBe(true);
    expect(out.fEndAt).toBe(now + 5000);
    expect(out.pomodoros).toBe(2);
  });

  it("treats an expired focus session as finished, rest not auto-started", () => {
    const out = normalizeTimerState(
      { workM: 50, breakM: 5, phase: "focus", fRunning: true, fEndAt: now - 1, pomodoros: 0 },
      now,
    );
    expect(out.phase).toBe("break");
    expect(out.fRunning).toBe(false);
    expect(out.fEndAt).toBeNull();
    expect(out.pomodoros).toBe(1);
  });

  it("does not leave a running flag without a deadline", () => {
    const out = normalizeTimerState(
      { phase: "break", fRunning: true, fEndAt: null, tRunning: true, tEndAt: null },
      now,
    );
    expect(out.phase).toBe("work");
    expect(out.fRunning).toBe(false);
    expect(out.tRunning).toBe(false);
    expect(out.tEndAt).toBeNull();
  });

  it("returns defaults for missing data", () => {
    const out = normalizeTimerState(null, now);
    expect(out.phase).toBe("work");
    expect(out.fRunning).toBe(false);
    expect(out.workM).toBe(25);
    expect(out.breakM).toBe(5);
    expect(out.soundId).toBe("mix");
  });
});
