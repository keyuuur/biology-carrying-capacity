import { describe, expect, it, vi } from "vitest";
import {
  createMissionState,
  missionReducer,
  type MissionState,
} from "./missionState";

vi.stubGlobal("crypto", { randomUUID: () => "test-run" });

function startMission(): MissionState {
  let state = createMissionState({
    runId: "test-run",
    startedAt: "2026-07-15T00:00:00.000Z",
  });
  state = missionReducer(state, { type: "set-class-code", value: "DEER2" });
  state = missionReducer(state, {
    type: "set-baseline-prediction",
    value: "remain-stable",
  });
  return missionReducer(state, { type: "start-mission" });
}

describe("eight-round mission reducer", () => {
  it("requires a valid class code and baseline prediction", () => {
    const initial = createMissionState({ runId: "test" });
    expect(missionReducer(initial, { type: "start-mission" })).toBe(initial);
    const withPrediction = missionReducer(initial, {
      type: "set-baseline-prediction",
      value: "remain-stable",
    });
    expect(missionReducer(withPrediction, { type: "start-mission" })).toBe(
      withPrediction,
    );
  });

  it("runs two deterministic baseline rounds", () => {
    let state = startMission();
    state = missionReducer(state, { type: "run-baseline-round" });
    state = missionReducer(state, { type: "run-baseline-round" });
    expect(state.phase).toBe("stewardship");
    expect(state.ecosystem).toMatchObject({ round: 2, deerPopulation: 30 });
    expect(state.outcomes).toHaveLength(2);
  });

  it("locks choices before revealing and resolves exactly one event", () => {
    let state = startMission();
    state = missionReducer(state, { type: "run-baseline-round" });
    state = missionReducer(state, { type: "run-baseline-round" });
    state = missionReducer(state, {
      type: "choose-action",
      value: "restore-food",
    });
    state = missionReducer(state, {
      type: "set-stewardship-prediction",
      value: "decrease",
    });
    state = missionReducer(state, { type: "commit-decision" });
    expect(state.stewardshipStep).toBe("committed");
    expect(state.revealedEvent).toBeNull();
    state = missionReducer(state, { type: "reveal-event" });
    expect(state.revealedEvent).toBe("emigration");
    state = missionReducer(state, { type: "resolve-stewardship-round" });
    expect(state.ecosystem.round).toBe(3);
    expect(state.outcomes).toHaveLength(3);
    expect(missionReducer(state, { type: "resolve-stewardship-round" })).toBe(
      state,
    );
  });

  it("replay keeps the class code but creates a fresh briefing", () => {
    const state = startMission();
    const replay = missionReducer(state, { type: "restart-same-code" });
    expect(replay.phase).toBe("briefing");
    expect(replay.classCodeInput).toBe("DEER2");
    expect(replay.outcomes).toEqual([]);
  });
});
