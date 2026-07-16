import { describe, expect, it } from "vitest";
import {
  createEcosystemState,
  resolveRound,
} from "../simulation/carryingCapacityModel";
import { STEWARDSHIP_ACTION_LIST } from "../simulation/catalogs";
import { createSeededEventOrder } from "../simulation/seededEvents";
import type {
  EcosystemState,
  EventId,
  RoundOutcome,
  StewardshipActionId,
  StewardshipDecision,
} from "../simulation/types";
import { calculateResilience } from "./resilience";

const STRONG_EVIDENCE = {
  complete: true,
  consistent: true,
  evidenceValid: true,
  mismatchCount: 0,
  feedback: {},
} as const;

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
      feedback: {},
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

  it.each([
    {
      actions: [
        "restore-food",
        "restore-food",
        "protect-water",
        "restore-space",
        "protect-water",
        "restore-space",
      ],
      expected: "strong",
    },
    {
      actions: [
        "restore-food",
        "protect-water",
        "restore-food",
        "restore-space",
        "protect-water",
        "restore-space",
      ],
      expected: "developing",
    },
    {
      actions: [
        "protect-water",
        "restore-food",
        "restore-space",
        "restore-food",
        "protect-water",
        "restore-space",
      ],
      expected: "developing",
    },
    {
      actions: [
        "protect-water",
        "restore-food",
        "restore-space",
        "protect-water",
        "restore-food",
        "restore-space",
      ],
      expected: "needs-attention",
    },
  ] as const)(
    "classifies the habitat-foundation round-count boundary as $expected",
    ({ actions, expected }) => {
      const outcomes = buildRunWithActions(actions);
      const result = calculateResilience(
        outcomes,
        outcomes.at(-1)!.stateAfter,
        STRONG_EVIDENCE,
      );

      expect(
        result.dimensions.find((dimension) => dimension.id === "foundation")
          ?.status,
      ).toBe(expected);
    },
  );

  it.each([
    ["DEER2", { resilient: 85, recovering: 114, needs: 71 }],
    ["HAB42", { resilient: 67, recovering: 167, needs: 36 }],
    ["K9LAB", { resilient: 43, recovering: 143, needs: 84 }],
  ] as const)(
    "audits every legal six-action strategy for %s",
    (code, expected) => {
      const eventOrder = createSeededEventOrder(code).events;
      const foundation = {
        strong: 0,
        developing: 0,
        "needs-attention": 0,
      };
      const overall = {
        resilient: 0,
        recovering: 0,
        "needs-another-strategy": 0,
      };
      let strategyCount = 0;

      forEachLegalStrategy(eventOrder, (outcomes, state) => {
        strategyCount += 1;
        const result = calculateResilience(outcomes, state, STRONG_EVIDENCE);
        const foundationDimension = result.dimensions.find(
          (dimension) => dimension.id === "foundation",
        );
        if (!foundationDimension) throw new Error("Missing foundation dimension");
        foundation[foundationDimension.status] += 1;
        overall[result.overall] += 1;
      });

      expect(strategyCount).toBe(270);
      expect(foundation).toEqual({
        strong: 54,
        developing: 138,
        "needs-attention": 78,
      });
      expect(overall).toEqual({
        resilient: expected.resilient,
        recovering: expected.recovering,
        "needs-another-strategy": expected.needs,
      });
    },
  );
});

function buildRunWithActions(
  actionIds: readonly StewardshipActionId[],
): RoundOutcome[] {
  const outcomes: RoundOutcome[] = [];
  let state = createEcosystemState();
  for (let round = 1; round <= 2; round += 1) {
    const outcome = resolveRound(state, null, null);
    outcomes.push(outcome);
    state = outcome.stateAfter;
  }
  const events = createSeededEventOrder("DEER2").events;
  actionIds.forEach((actionId, index) => {
    const outcome = resolveRound(
      state,
      { round: index + 3, actionId, prediction: "remain-stable" },
      events[index],
    );
    outcomes.push(outcome);
    state = outcome.stateAfter;
  });
  return outcomes;
}

function forEachLegalStrategy(
  eventOrder: readonly EventId[],
  inspect: (outcomes: readonly RoundOutcome[], state: EcosystemState) => void,
): void {
  const outcomes: RoundOutcome[] = [];
  let state = createEcosystemState();
  for (let round = 1; round <= 2; round += 1) {
    const outcome = resolveRound(state, null, null);
    outcomes.push(outcome);
    state = outcome.stateAfter;
  }

  const visit = (
    eventIndex: number,
    currentState: EcosystemState,
    currentOutcomes: readonly RoundOutcome[],
  ): void => {
    if (eventIndex === eventOrder.length) {
      inspect(currentOutcomes, currentState);
      return;
    }

    for (const action of STEWARDSHIP_ACTION_LIST) {
      if (currentState.baseResources[action.resource] >= 50) continue;
      const outcome = resolveRound(
        currentState,
        {
          round: eventIndex + 3,
          actionId: action.id,
          prediction: "remain-stable",
        },
        eventOrder[eventIndex],
      );
      visit(eventIndex + 1, outcome.stateAfter, [
        ...currentOutcomes,
        outcome,
      ]);
    }
  };

  visit(0, state, outcomes);
}
