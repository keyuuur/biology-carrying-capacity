import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyPopulationChange } from "../simulation/carryingCapacityModel";
import type { DemographicProcess, MiniCerDraft } from "../learning/miniCer";
import {
  createMissionState,
  createRunId,
  missionReducer,
  type MissionState,
} from "./missionState";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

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

function completeBaseline(state = startMission()): MissionState {
  for (let round = 0; round < 2; round += 1) {
    state = missionReducer(state, { type: "run-baseline-round" });
    state = missionReducer(state, { type: "continue-baseline" });
  }
  return state;
}

function completeRounds(): MissionState {
  let state = completeBaseline();
  const actions = [
    "restore-food",
    "protect-water",
    "restore-space",
    "restore-food",
    "protect-water",
    "restore-space",
  ] as const;
  for (const actionId of actions) {
    state = missionReducer(state, { type: "choose-action", value: actionId });
    state = missionReducer(state, {
      type: "set-stewardship-prediction",
      value: "remain-stable",
    });
    state = missionReducer(state, { type: "commit-decision" });
    state = missionReducer(state, { type: "reveal-event" });
    state = missionReducer(state, { type: "resolve-stewardship-round" });
    state = missionReducer(state, { type: "continue-stewardship" });
  }
  return state;
}

function consistentCer(state: MissionState): MiniCerDraft {
  const baseline = state.outcomes[1];
  const round = state.outcomes[2];
  const processes: DemographicProcess[] = [];
  if (round.demographics.births) processes.push("births");
  if (
    round.demographics.naturalDeaths +
    round.demographics.densityDeaths +
    round.demographics.eventDeaths
  )
    processes.push("deaths");
  if (round.demographics.immigration) processes.push("immigration");
  if (round.demographics.emigration) processes.push("emigration");
  return {
    claimId: "population-responded",
    baselineRound: 2,
    stewardshipRound: 3,
    driver: round.eventId ?? round.limitingFactors[0],
    capacityDirection:
      round.carryingCapacity > baseline.carryingCapacity
        ? "increased"
        : round.carryingCapacity < baseline.carryingCapacity
          ? "decreased"
          : "stayed-similar",
    processes,
    populationDirection: classifyPopulationChange(
      round.deerBefore,
      round.deerAfter,
    ),
    explanation:
      "The selected evidence shows how births, deaths, or movement changed the deer population.",
  };
}

describe("local run identifiers", () => {
  it("prefers randomUUID", () => {
    vi.stubGlobal("crypto", {
      randomUUID: () => "00000000-0000-4000-8000-000000000001",
      getRandomValues: vi.fn(),
    });
    expect(createRunId()).toBe(
      "anonymous-00000000-0000-4000-8000-000000000001",
    );
    expect(globalThis.crypto.getRandomValues).not.toHaveBeenCalled();
  });

  it("falls back to getRandomValues when randomUUID is unavailable", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (values: Uint32Array) => {
        values.set([1, 2, 3, 4]);
        return values;
      },
    });
    expect(createRunId()).toBe(
      "anonymous-00000001000000020000000300000004",
    );
  });

  it("creates a local identifier when both crypto APIs are unavailable", () => {
    vi.stubGlobal("crypto", undefined);
    vi.spyOn(Date, "now").mockReturnValue(1_000);
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    expect(createRunId()).toMatch(/^anonymous-rs-[a-z0-9]+-zik0zk$/);
  });
});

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

  it("persists a review stop after each deterministic baseline round", () => {
    let state = startMission();
    state = missionReducer(state, { type: "run-baseline-round" });
    expect(state).toMatchObject({
      phase: "baseline",
      baselineStep: "review",
      ecosystem: { round: 1, deerPopulation: 30 },
    });
    const duplicate = missionReducer(state, { type: "run-baseline-round" });
    expect(duplicate).toBe(state);

    state = missionReducer(state, { type: "continue-baseline" });
    expect(state.baselineStep).toBe("ready");
    state = missionReducer(state, { type: "run-baseline-round" });
    expect(state).toMatchObject({ phase: "baseline", baselineStep: "review" });
    state = missionReducer(state, { type: "continue-baseline" });
    expect(state.phase).toBe("stewardship");
    expect(state.outcomes).toHaveLength(2);
  });

  it("locks choices before revealing and resolves exactly one event", () => {
    let state = completeBaseline();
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

  it("rejects choosing or committing an action for a maxed resource", () => {
    let state = completeBaseline();
    state = {
      ...state,
      ecosystem: {
        ...state.ecosystem,
        baseResources: { ...state.ecosystem.baseResources, food: 50 },
      },
    };
    expect(
      missionReducer(state, { type: "choose-action", value: "restore-food" }),
    ).toBe(state);

    state = {
      ...state,
      decisionDraft: { actionId: "restore-food", prediction: "increase" },
    };
    expect(missionReducer(state, { type: "commit-decision" })).toBe(state);
  });

  it("checks complete CER evidence at most twice", () => {
    let state = completeRounds();
    state = missionReducer(state, { type: "set-cer", value: consistentCer(state) });
    state = missionReducer(state, { type: "check-cer-evidence" });
    state = missionReducer(state, { type: "check-cer-evidence" });
    state = missionReducer(state, { type: "check-cer-evidence" });
    expect(state.cerCheckAttempts).toBe(2);
  });

  it("requires a check before accepting an inconsistent complete CER", () => {
    let state = completeRounds();
    const consistent = consistentCer(state);
    const draft: MiniCerDraft = {
      ...consistent,
      capacityDirection:
        consistent.capacityDirection === "increased"
          ? "decreased"
          : "increased",
    };
    state = missionReducer(state, { type: "set-cer", value: draft });
    expect(missionReducer(state, { type: "complete-mission" })).toBe(state);
    state = missionReducer(state, { type: "check-cer-evidence" });
    state = missionReducer(state, {
      type: "complete-mission",
      completedAt: "2026-07-16T00:00:00.000Z",
    });
    expect(state.phase).toBe("results");
  });

  it("requires the evidence-check stage even when the CER is consistent", () => {
    let state = completeRounds();
    state = missionReducer(state, {
      type: "set-cer",
      value: consistentCer(state),
    });
    expect(missionReducer(state, { type: "complete-mission" })).toBe(state);

    state = missionReducer(state, { type: "check-cer-evidence" });
    state = missionReducer(state, { type: "complete-mission" });
    expect(state.phase).toBe("results");
  });

  it("replay keeps the class code but creates a fresh briefing", () => {
    const state = startMission();
    const replay = missionReducer(state, { type: "restart-same-code" });
    expect(replay.phase).toBe("briefing");
    expect(replay.classCodeInput).toBe("DEER2");
    expect(replay.outcomes).toEqual([]);
    expect(replay.cerCheckAttempts).toBe(0);
  });
});
