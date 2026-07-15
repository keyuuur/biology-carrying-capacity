import { describe, expect, it } from "vitest";
import {
  createEcosystemState,
  resolveRound,
} from "../simulation/carryingCapacityModel";
import type { StewardshipDecision } from "../simulation/types";
import { createMiniCerDraft, validateMiniCer } from "./miniCer";

function forageRound() {
  const first = resolveRound(createEcosystemState(), null, null);
  const second = resolveRound(first.stateAfter, null, null);
  const decision: StewardshipDecision = {
    round: 3,
    actionId: "restore-food",
    prediction: "decrease",
  };
  const third = resolveRound(second.stateAfter, decision, "emigration");
  return [first, second, third];
}

describe("mini-CER consistency", () => {
  it("accepts round 0 evidence when the selected claim and accounting match", () => {
    const outcomes = forageRound();
    const draft = {
      ...createMiniCerDraft(),
      claimId: "capacity-changed" as const,
      baselineRound: 0,
      stewardshipRound: 3,
      driver: "food" as const,
      capacityDirection: "increased" as const,
      processes: ["births", "deaths", "emigration"] as const,
      populationDirection: "decrease" as const,
      explanation:
        "Restoring food raised K, while births, deaths, and emigration changed N.",
    };
    expect(
      validateMiniCer({ ...draft, processes: [...draft.processes] }, outcomes),
    ).toEqual({
      complete: true,
      consistent: true,
      evidenceValid: true,
      mismatchCount: 0,
    });
  });

  it("flags evidence that does not demonstrate the claim or omits a process", () => {
    const outcomes = forageRound();
    const result = validateMiniCer(
      {
        ...createMiniCerDraft(),
        claimId: "capacity-changed",
        baselineRound: 0,
        stewardshipRound: 3,
        driver: "food",
        capacityDirection: "increased",
        processes: ["births"],
        populationDirection: "decrease",
        explanation:
          "The graph and round record provide evidence for this claim.",
      },
      outcomes.map((round) =>
        round.round === 3 ? { ...round, carryingCapacity: 30 } : round,
      ),
    );
    expect(result.complete).toBe(true);
    expect(result.consistent).toBe(false);
    expect(result.evidenceValid).toBe(false);
    expect(result.mismatchCount).toBeGreaterThanOrEqual(2);
  });

  it("does not treat balanced turnover as a changed population graph point", () => {
    const first = resolveRound(createEcosystemState(), null, null);
    const second = resolveRound(first.stateAfter, null, null);
    const third = resolveRound(
      second.stateAfter,
      {
        round: 3,
        actionId: "protect-water",
        prediction: "remain-stable",
      },
      "drought",
    );
    const result = validateMiniCer(
      {
        ...createMiniCerDraft(),
        claimId: "population-responded",
        baselineRound: 0,
        stewardshipRound: 3,
        driver: "food",
        capacityDirection: "stayed-similar",
        processes: ["births", "deaths"],
        populationDirection: "remain-stable",
        explanation:
          "Births and deaths occurred, but the selected population points are equal.",
      },
      [first, second, third],
    );
    expect(result.evidenceValid).toBe(false);
    expect(result.consistent).toBe(false);
  });
});
