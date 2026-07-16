import { describe, expect, it } from "vitest";
import {
  createEcosystemState,
  resolveRound,
} from "../simulation/carryingCapacityModel";
import type { ResilienceSummary } from "./resilience";
import {
  formatAnonymousReport,
  SCENARIO_ID,
  SESSION_RESULT_SCHEMA_VERSION,
  SIMULATION_VERSION,
  type AnonymousResult,
} from "./resultSchema";

function resultFixture(): AnonymousResult {
  const first = resolveRound(createEcosystemState(), null, null);
  const second = resolveRound(first.stateAfter, null, null);
  const third = resolveRound(
    second.stateAfter,
    { round: 3, actionId: "restore-food", prediction: "decrease" },
    "emigration",
  );
  const resilience: ResilienceSummary = {
    overall: "recovering",
    dimensions: [
      {
        id: "evidence",
        title: "Evidence use",
        status: "strong",
        detail: "The structured evidence agrees with the model record.",
      },
    ],
  };
  return {
    schemaVersion: SESSION_RESULT_SCHEMA_VERSION,
    simulationVersion: SIMULATION_VERSION,
    scenarioId: SCENARIO_ID,
    runId: "anonymous-test",
    classCode: "DEER2",
    startedAt: "2026-07-16T12:00:00.000Z",
    completedAt: "2026-07-16T12:15:00.000Z",
    rounds: [first, second, third],
    cer: {
      claimId: "capacity-changed",
      baselineRound: 0,
      stewardshipRound: 3,
      driver: "food",
      capacityDirection: "increased",
      processes: ["births", "deaths", "emigration"],
      populationDirection: "decrease",
      explanation:
        "Restoring food increased K while emigration lowered the deer population.",
    },
    resilience,
  };
}

describe("anonymous report", () => {
  it("includes the exact CER evidence and every structured selection", () => {
    const report = formatAnonymousReport(resultFixture());

    expect(report).toContain(
      "Claim: Changing a limiting resource changed carrying capacity.",
    );
    expect(report).toContain("Baseline evidence: round 0 — N 30, K 30");
    expect(report).toContain("Stewardship evidence: round 3 — N 26, K 35");
    expect(report).toContain("Causal driver: food");
    expect(report).toContain("K direction: increased");
    expect(report).toContain(
      "Demographic processes: births, deaths, emigration",
    );
    expect(report).toContain("Population direction: decrease");
    expect(report).toContain("Explanation: Restoring food increased K");
  });

  it("includes action, prediction, event, resources, N/K, and accounting", () => {
    const report = formatAnonymousReport(resultFixture());

    expect(report).toContain("R3: action Restore native forage;");
    expect(report).toContain("prediction decrease;");
    expect(report).toContain("event Corridor dispersal;");
    expect(report).toContain("resources food 35, water 40, space 40;");
    expect(report).toContain("K 35;");
    expect(report).toContain("N 30→26 (decrease);");
    expect(report).toContain("action K impact 30→35 (+5);");
    expect(report).toContain("births +9, natural deaths −2, crowding deaths −6");
    expect(report).toContain("emigration −5");
  });
});
