import { describe, expect, it } from "vitest";
import {
  createEcosystemState,
  resolveRound,
} from "../simulation/carryingCapacityModel";
import type { StewardshipDecision } from "../simulation/types";
import {
  createMiniCerDraft,
  getCausalDrivers,
  getMiniCerScaffold,
  getSupportedStewardshipEvidence,
  validateMiniCer,
} from "./miniCer";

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
      feedback: {},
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
    expect(result.feedback.claim).toMatch(/graph points/i);
    expect(result.feedback.processes).toMatch(/greater than zero/i);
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

  it("gives field-specific feedback for every structured mismatch", () => {
    const result = validateMiniCer(
      {
        ...createMiniCerDraft(),
        claimId: "capacity-changed",
        baselineRound: 0,
        stewardshipRound: 3,
        driver: "disease",
        capacityDirection: "decreased",
        processes: ["births"],
        populationDirection: "increase",
        explanation:
          "This complete response deliberately selects mismatched evidence fields.",
      },
      forageRound(),
    );

    expect(Object.keys(result.feedback).sort()).toEqual(
      ["capacityDirection", "driver", "populationDirection", "processes"].sort(),
    );
    expect(result.mismatchCount).toBe(4);
  });

  it("does not accept an event as a driver when it had no K or N effect", () => {
    const first = resolveRound(createEcosystemState(), null, null);
    const second = resolveRound(first.stateAfter, null, null);
    const stateWithMaxDrought = {
      ...second.stateAfter,
      modifiers: { ...second.stateAfter.modifiers, water: -20 },
    };
    const third = resolveRound(
      stateWithMaxDrought,
      {
        round: 3,
        actionId: "protect-water",
        prediction: "decrease",
      },
      "drought",
    );
    const result = validateMiniCer(
      {
        ...createMiniCerDraft(),
        claimId: "capacity-changed",
        baselineRound: 0,
        stewardshipRound: 3,
        driver: "drought",
        capacityDirection: "decreased",
        processes: ["births", "deaths"],
        populationDirection: "decrease",
        explanation:
          "Drought appeared in the round but did not change the selected K or N record.",
      },
      [first, second, third],
    );

    expect(result.feedback.driver).toMatch(/actually changed/i);
  });

  it("offers a causal driver for every available claim type", () => {
    const capacityRound = forageRound()[2];
    const first = resolveRound(createEcosystemState(), null, null);
    const second = resolveRound(first.stateAfter, null, null);
    const overshootRound = resolveRound(
      second.stateAfter,
      {
        round: 3,
        actionId: "protect-water",
        prediction: "increase",
      },
      "immigration",
    );

    expect(getCausalDrivers(capacityRound, "capacity-changed")).toContain(
      "food",
    );
    expect(getCausalDrivers(overshootRound, "overshoot").length).toBeGreaterThan(
      0,
    );
    expect(
      getCausalDrivers(overshootRound, "population-responded"),
    ).toContain("immigration");
  });

  it("offers only stewardship evidence that visibly supports the chosen claim and baseline", () => {
    const outcomes = forageRound();
    expect(
      getSupportedStewardshipEvidence(outcomes, "capacity-changed", 2).map(
        (round) => round.round,
      ),
    ).toEqual([3]);
    expect(
      getSupportedStewardshipEvidence(outcomes, "overshoot", 2),
    ).toEqual([]);
    expect(
      getSupportedStewardshipEvidence(outcomes, "population-responded", 2).map(
        (round) => round.round,
      ),
    ).toEqual([3]);
  });

  it("derives zero and positive process choices without adding them to saved CER data", () => {
    const outcomes = forageRound();
    const scaffold = getMiniCerScaffold(outcomes, {
      ...createMiniCerDraft(),
      claimId: "capacity-changed",
      baselineRound: 2,
      stewardshipRound: 3,
    });
    expect(scaffold.baseline?.round).toBe(2);
    expect(scaffold.positiveProcesses).toEqual([
      "births",
      "deaths",
      "emigration",
    ]);
    expect(scaffold.zeroProcesses).toEqual(["immigration"]);
    expect(scaffold.capacityDirection).toBe("increased");
    expect(scaffold.populationDirection).toBe("decrease");
    expect(scaffold.drivers).toContain("food");
  });
});
