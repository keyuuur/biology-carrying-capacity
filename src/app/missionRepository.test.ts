import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMissionState, missionReducer, type MissionState } from "./missionState";
import {
  clearCompletedResult,
  clearMission,
  loadCompletedResult,
  loadMission,
  mergeStorageNotices,
  MISSION_STORAGE_KEY,
  RESULT_STORAGE_KEY,
  saveCompletedResult,
  saveMission,
  shouldPersistMission,
} from "./missionRepository";

const store = new Map<string, string>();
const storage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    store.set(key, value);
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
};
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: storage,
});

function startMission(): MissionState {
  let state = createMissionState({ runId: "restore-me", startedAt: "now" });
  state = missionReducer(state, { type: "set-class-code", value: "DEER2" });
  state = missionReducer(state, {
    type: "set-baseline-prediction",
    value: "remain-stable",
  });
  return missionReducer(state, { type: "start-mission" });
}

function baselineReview(): MissionState {
  return missionReducer(startMission(), { type: "run-baseline-round" });
}

function stewardshipCommitted(): MissionState {
  let state = baselineReview();
  state = missionReducer(state, { type: "continue-baseline" });
  state = missionReducer(state, { type: "run-baseline-round" });
  state = missionReducer(state, { type: "continue-baseline" });
  state = missionReducer(state, { type: "choose-action", value: "restore-food" });
  state = missionReducer(state, {
    type: "set-stewardship-prediction",
    value: "decrease",
  });
  return missionReducer(state, { type: "commit-decision" });
}

function completedMission(): MissionState {
  let state = startMission();
  for (let round = 1; round <= 2; round += 1) {
    state = missionReducer(state, { type: "run-baseline-round" });
    state = missionReducer(state, { type: "continue-baseline" });
  }
  for (let round = 3; round <= 8; round += 1) {
    state = missionReducer(state, {
      type: "choose-action",
      value: round <= 6 ? "restore-food" : "protect-water",
    });
    state = missionReducer(state, {
      type: "set-stewardship-prediction",
      value: "increase",
    });
    state = missionReducer(state, { type: "commit-decision" });
    state = missionReducer(state, { type: "reveal-event" });
    state = missionReducer(state, { type: "resolve-stewardship-round" });
    state = missionReducer(state, { type: "continue-stewardship" });
  }
  state = missionReducer(state, {
    type: "set-cer",
    value: {
      claimId: "population-responded",
      baselineRound: 0,
      stewardshipRound: 3,
      driver: "food",
      capacityDirection: "increased",
      processes: ["births", "deaths", "emigration"],
      populationDirection: "decrease",
      explanation:
        "Food changed carrying capacity while births, deaths, and dispersal changed N.",
    },
  });
  state = missionReducer(state, { type: "check-cer-evidence" });
  return missionReducer(state, {
    type: "complete-mission",
    completedAt: "2026-07-16T00:00:00.000Z",
  });
}

describe("mission repository", () => {
  beforeEach(() => store.clear());
  afterEach(() => vi.restoreAllMocks());

  it("saves a version-2 envelope and restores an in-progress mission", () => {
    const state = baselineReview();
    expect(saveMission(state)).toBeNull();
    expect(JSON.parse(store.get(MISSION_STORAGE_KEY)!).storageSchemaVersion).toBe(2);
    expect(loadMission().state).toMatchObject({
      runId: "restore-me",
      schemaVersion: "2.1.0",
      baselineStep: "review",
    });
  });

  it("migrates a valid version-1 mission and restores the baseline review stop", () => {
    const state = baselineReview() as MissionState & Record<string, unknown>;
    const legacy = structuredClone(state) as Record<string, unknown>;
    legacy.schemaVersion = "2.0.0";
    delete legacy.baselineStep;
    delete legacy.cerCheckAttempts;
    store.set(
      MISSION_STORAGE_KEY,
      JSON.stringify({
        storageSchemaVersion: 1,
        savedAt: "then",
        missionState: legacy,
      }),
    );
    expect(loadMission().state).toMatchObject({
      schemaVersion: "2.1.0",
      baselineStep: "review",
      cerCheckAttempts: 0,
    });
  });

  it("migrates completed version-1 missions with the CER check satisfied", () => {
    const legacy = structuredClone(completedMission()) as unknown as Record<
      string,
      unknown
    >;
    legacy.schemaVersion = "2.0.0";
    delete legacy.baselineStep;
    delete legacy.cerCheckAttempts;
    store.set(
      MISSION_STORAGE_KEY,
      JSON.stringify({
        storageSchemaVersion: 1,
        savedAt: "then",
        missionState: legacy,
      }),
    );
    expect(loadMission().state).toMatchObject({
      phase: "results",
      schemaVersion: "2.1.0",
      cerCheckAttempts: 2,
    });
  });

  it("rejects a results save that bypassed the evidence-check stage", () => {
    const state = completedMission();
    expect(saveMission(state)).toBeNull();
    const envelope = JSON.parse(store.get(MISSION_STORAGE_KEY)!);
    envelope.missionState.cerCheckAttempts = 0;
    store.set(MISSION_STORAGE_KEY, JSON.stringify(envelope));
    expect(loadMission().state).toBeNull();
  });

  it("restores legal committed and revealed partial steps", () => {
    const committed = stewardshipCommitted();
    expect(saveMission(committed)).toBeNull();
    expect(loadMission().state?.stewardshipStep).toBe("committed");

    const revealed = missionReducer(committed, { type: "reveal-event" });
    expect(saveMission(revealed)).toBeNull();
    expect(loadMission().state).toMatchObject({
      stewardshipStep: "revealed",
      revealedEvent: "emigration",
    });
  });

  it("rejects tampered outcome chains and current ecosystem state", () => {
    const state = baselineReview();
    saveMission(state);
    const envelope = JSON.parse(store.get(MISSION_STORAGE_KEY)!);
    envelope.missionState.outcomes[0].deerAfter = 31;
    store.set(MISSION_STORAGE_KEY, JSON.stringify(envelope));
    expect(loadMission().state).toBeNull();

    saveMission(state);
    const second = JSON.parse(store.get(MISSION_STORAGE_KEY)!);
    second.missionState.ecosystem.deerPopulation = 31;
    store.set(MISSION_STORAGE_KEY, JSON.stringify(second));
    expect(loadMission().state).toBeNull();
  });

  it("rejects event-order and partial-step tampering", () => {
    const state = stewardshipCommitted();
    saveMission(state);
    const envelope = JSON.parse(store.get(MISSION_STORAGE_KEY)!);
    envelope.missionState.eventOrder.reverse();
    store.set(MISSION_STORAGE_KEY, JSON.stringify(envelope));
    expect(loadMission().state).toBeNull();

    saveMission(state);
    const second = JSON.parse(store.get(MISSION_STORAGE_KEY)!);
    second.missionState.committedDecision.round = 8;
    store.set(MISSION_STORAGE_KEY, JSON.stringify(second));
    expect(loadMission().state).toBeNull();
  });

  it("rejects out-of-range resources and malformed CER references", () => {
    const state = stewardshipCommitted();
    saveMission(state);
    const envelope = JSON.parse(store.get(MISSION_STORAGE_KEY)!);
    envelope.missionState.ecosystem.baseResources.food = 33;
    store.set(MISSION_STORAGE_KEY, JSON.stringify(envelope));
    expect(loadMission().state).toBeNull();

    saveMission(state);
    const second = JSON.parse(store.get(MISSION_STORAGE_KEY)!);
    second.missionState.cer.stewardshipRound = 8;
    store.set(MISSION_STORAGE_KEY, JSON.stringify(second));
    expect(loadMission().state).toBeNull();
  });

  it("removes damaged app state without touching other keys", () => {
    store.set(MISSION_STORAGE_KEY, "{broken");
    store.set("other-app", "keep");
    expect(loadMission()).toMatchObject({ state: null });
    expect(store.get("other-app")).toBe("keep");
  });

  it("clears only this app's keys", () => {
    store.set(MISSION_STORAGE_KEY, "mission");
    store.set(RESULT_STORAGE_KEY, "result");
    store.set("other-app", "keep");
    expect(clearMission()).toBeNull();
    expect(clearCompletedResult()).toBeNull();
    expect(store.has(MISSION_STORAGE_KEY)).toBe(false);
    expect(store.has(RESULT_STORAGE_KEY)).toBe(false);
    expect(store.get("other-app")).toBe("keep");
  });

  it("returns a playable warning when storage reads throw", () => {
    vi.spyOn(storage, "getItem").mockImplementation(() => {
      throw new DOMException("blocked");
    });
    expect(loadMission()).toMatchObject({ state: null });
    expect(loadMission().notice).toContain("still play");
    expect(loadCompletedResult()).toMatchObject({ result: null });
  });

  it("returns warnings instead of throwing when writes or removals fail", () => {
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("blocked");
    });
    expect(saveMission(createMissionState({ runId: "safe" }))).toContain("refresh");
    expect(saveCompletedResult({} as never)).toContain("refresh");
    vi.restoreAllMocks();
    vi.spyOn(storage, "removeItem").mockImplementation(() => {
      throw new DOMException("blocked");
    });
    expect(clearMission()).toContain("cleanup");
    expect(clearCompletedResult()).toContain("cleanup");
  });

  it("merges simultaneous storage notices without erasing either", () => {
    expect(mergeStorageNotices("Mission warning.", "Result warning.")).toBe(
      "Mission warning. Result warning.",
    );
    expect(mergeStorageNotices("Same warning.", "Same warning.")).toBe(
      "Same warning.",
    );
  });

  it("does not persist a pristine briefing after explicit cleanup", () => {
    expect(shouldPersistMission(createMissionState({ runId: "clean" }))).toBe(false);
  });

  it("persists briefing choices and same-season replay codes", () => {
    const initial = createMissionState({ runId: "choices" });
    const withPrediction = missionReducer(initial, {
      type: "set-baseline-prediction",
      value: "remain-stable",
    });
    const sameSeasonBriefing = createMissionState({
      runId: "replay",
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

  it("removes an incompatible completed result", () => {
    store.set(
      RESULT_STORAGE_KEY,
      JSON.stringify({ schemaVersion: "1.0.0", rounds: [] }),
    );
    expect(loadCompletedResult().result).toBeNull();
    expect(store.has(RESULT_STORAGE_KEY)).toBe(false);
  });
});
