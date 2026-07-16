import { beforeEach, describe, expect, it } from "vitest";
import { createMissionState, missionReducer } from "./missionState";
import {
  clearMission,
  loadCompletedResult,
  loadMission,
  MISSION_STORAGE_KEY,
  RESULT_STORAGE_KEY,
  saveMission,
  shouldPersistMission,
} from "./missionRepository";

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  },
});

describe("mission repository", () => {
  beforeEach(() => store.clear());

  it("saves and restores an in-progress mission", () => {
    const state = createMissionState({ runId: "restore-me", startedAt: "now" });
    expect(saveMission(state)).toBeNull();
    expect(loadMission().state?.runId).toBe("restore-me");
  });

  it("removes damaged app state without touching other keys", () => {
    store.set(MISSION_STORAGE_KEY, "{broken");
    store.set("other-app", "keep");
    expect(loadMission().state).toBeNull();
    expect(store.get("other-app")).toBe("keep");
  });

  it("clears only the mission key", () => {
    store.set(MISSION_STORAGE_KEY, "value");
    clearMission();
    expect(store.has(MISSION_STORAGE_KEY)).toBe(false);
  });

  it("does not persist a pristine briefing after explicit cleanup", () => {
    expect(shouldPersistMission(createMissionState())).toBe(false);
  });

  it("persists briefing choices and same-season replay codes", () => {
    const initial = createMissionState();
    const withPrediction = missionReducer(initial, {
      type: "set-baseline-prediction",
      value: "remain-stable",
    });
    const sameSeasonBriefing = createMissionState({
      classCodeInput: "K9LAB",
    });

    expect(shouldPersistMission(withPrediction)).toBe(true);
    expect(shouldPersistMission(sameSeasonBriefing)).toBe(true);
  });

  it("rejects storage versions without an explicit migration", () => {
    store.set(
      MISSION_STORAGE_KEY,
      JSON.stringify({ storageSchemaVersion: 99, missionState: {} }),
    );
    expect(loadMission().state).toBeNull();
    expect(store.has(MISSION_STORAGE_KEY)).toBe(false);
  });

  it("rejects valid JSON with an impossible mission phase", () => {
    const state = createMissionState({ runId: "corrupt", startedAt: "now" });
    saveMission(state);
    const envelope = JSON.parse(store.get(MISSION_STORAGE_KEY)!);
    envelope.missionState.phase = "results";
    envelope.missionState.completedAt = "later";
    store.set(MISSION_STORAGE_KEY, JSON.stringify(envelope));
    expect(loadMission().state).toBeNull();
    expect(store.has(MISSION_STORAGE_KEY)).toBe(false);
  });

  it("removes an incompatible completed result", () => {
    store.set(
      RESULT_STORAGE_KEY,
      JSON.stringify({ schemaVersion: "1.0.0", rounds: [] }),
    );
    expect(loadCompletedResult()).toBeNull();
    expect(store.has(RESULT_STORAGE_KEY)).toBe(false);
  });

  it("removes a version-correct result with malformed rounds", () => {
    store.set(
      RESULT_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: "2.0.0",
        simulationVersion: "2.0.0",
        scenarioId: "deer-habitat-stewardship-v2",
        runId: "broken",
        classCode: "DEER2",
        startedAt: "now",
        completedAt: "later",
        rounds: Array.from({ length: 8 }, () => ({})),
        cer: { explanation: "enough", processes: [] },
        resilience: { overall: "recovering", dimensions: [] },
      }),
    );
    expect(loadCompletedResult()).toBeNull();
  });
});
