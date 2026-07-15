import { describe, expect, it } from "vitest";
import {
  createEcosystemState,
  resolveRound,
} from "../simulation/carryingCapacityModel";
import type { RoundOutcome, StewardshipDecision } from "../simulation/types";
import { calculateResilience } from "./resilience";

function buildRun(): RoundOutcome[] {
  const outcomes: RoundOutcome[] = [];
  let state = createEcosystemState();
  for (let round = 1; round <= 2; round += 1) {
    const outcome = resolveRound(state, null, null);
    outcomes.push(outcome);
    state = outcome.stateAfter;
  }
  const events = [
    "drought",
    "immigration",
    "disease",
    "severe-storm",
    "emigration",
    "good-growing-season",
  ] as const;
  for (let index = 0; index < events.length; index += 1) {
    const decision: StewardshipDecision = {
      round: index + 3,
      actionId:
        index < 2
          ? "restore-food"
          : index < 4
            ? "protect-water"
            : "restore-space",
      prediction: "remain-stable",
    };
    const outcome = resolveRound(state, decision, events[index]);
    outcomes.push(outcome);
    state = outcome.stateAfter;
  }
  return outcomes;
}

describe("resilience profile", () => {
  it("returns four qualitative dimensions without a numeric score", () => {
    const outcomes = buildRun();
    const result = calculateResilience(outcomes, outcomes.at(-1)!.stateAfter, {
      complete: true,
      consistent: true,
      evidenceValid: true,
      mismatchCount: 0,
    });
    expect(result.dimensions.map((item) => item.id)).toEqual([
      "balance",
      "foundation",
      "recovery",
      "evidence",
    ]);
    expect(["resilient", "recovering", "needs-another-strategy"]).toContain(
      result.overall,
    );
  });
});
