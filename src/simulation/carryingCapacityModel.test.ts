import { describe, expect, it } from "vitest";
import {
  calculateActionImpact,
  calculateCapacity,
  calculateDemographics,
  classifyPopulationChange,
  createEcosystemState,
  resolveRound,
} from "./carryingCapacityModel";
import type { EcosystemState, StewardshipDecision } from "./types";

describe("stewardship population model", () => {
  it("creates the approved starting habitat", () => {
    const state = createEcosystemState();
    expect(state).toEqual({
      round: 0,
      baseResources: { food: 30, water: 40, space: 40 },
      modifiers: { food: 0, water: 0, space: 0 },
      deerPopulation: 30,
    });
    expect(calculateCapacity(state.baseResources, state.modifiers)).toEqual({
      effectiveResources: { food: 30, water: 40, space: 40 },
      carryingCapacity: 30,
      limitingFactors: ["food"],
    });
  });

  it.each([
    [30, 30, 9, 2, 7, 30],
    [20, 30, 6, 1, 3, 22],
    [40, 30, 12, 2, 13, 37],
    [30, 35, 9, 2, 6, 31],
  ])(
    "accounts for N=%i and K=%i",
    (population, capacity, births, natural, density, next) => {
      const result = calculateDemographics(population, capacity, null);
      expect(result).toMatchObject({
        births,
        naturalDeaths: natural,
        densityDeaths: density,
      });
      expect(population + births - natural - density).toBe(next);
    },
  );

  it("keeps both baseline rounds stable with visible turnover", () => {
    const first = resolveRound(createEcosystemState(), null, null);
    const second = resolveRound(first.stateAfter, null, null);
    expect([first.deerAfter, second.deerAfter]).toEqual([30, 30]);
    expect(first.demographics).toEqual({
      births: 9,
      naturalDeaths: 2,
      densityDeaths: 7,
      eventDeaths: 0,
      immigration: 0,
      emigration: 0,
    });
  });

  it("applies action, event, capacity, mortality, and modifier decay in order", () => {
    const state: EcosystemState = {
      ...createEcosystemState(),
      round: 2,
    };
    const decision: StewardshipDecision = {
      round: 3,
      actionId: "restore-food",
      prediction: "decrease",
    };
    const result = resolveRound(state, decision, "drought");

    expect(result.stateAfter.baseResources.food).toBe(35);
    expect(result.effectiveResources).toEqual({
      food: 35,
      water: 25,
      space: 40,
    });
    expect(result.carryingCapacity).toBe(25);
    expect(result.limitingFactors).toEqual(["water"]);
    expect(result.stateAfter.modifiers.water).toBe(-10);
    expect(result.stateAfter.deerPopulation).toBe(28);
  });

  it("keeps migration separate from carrying capacity", () => {
    const state = { ...createEcosystemState(), round: 2 };
    const decision: StewardshipDecision = {
      round: 3,
      actionId: "restore-food",
      prediction: "increase",
    };
    const result = resolveRound(state, decision, "immigration");
    expect(result.carryingCapacity).toBe(35);
    expect(result.demographics.immigration).toBe(5);
    expect(result.deerAfter).toBe(36);
  });

  it("reports disease deaths as density dependent", () => {
    expect(calculateDemographics(30, 30, "disease").eventDeaths).toBe(2);
    expect(
      calculateDemographics(40, 20, "disease").eventDeaths,
    ).toBeGreaterThan(2);
  });

  it("recognizes tied co-limiting resources and approved prediction bands", () => {
    expect(
      calculateCapacity(
        { food: 30, water: 30, space: 40 },
        { food: 0, water: 0, space: 0 },
      ).limitingFactors,
    ).toEqual(["food", "water"]);
    expect(classifyPopulationChange(30, 32)).toBe("increase");
    expect(classifyPopulationChange(30, 28)).toBe("decrease");
    expect(classifyPopulationChange(30, 31)).toBe("remain-stable");
  });

  it("makes the matching stewardship action mitigate each resource shock", () => {
    const state = { ...createEcosystemState(), round: 2 };
    const decision = (
      actionId: StewardshipDecision["actionId"],
    ): StewardshipDecision => ({
      round: 3,
      actionId,
      prediction: "decrease",
    });
    const droughtWithWater = resolveRound(
      state,
      decision("protect-water"),
      "drought",
    );
    const droughtWithoutWater = resolveRound(
      state,
      decision("restore-food"),
      "drought",
    );
    expect(droughtWithWater.carryingCapacity).toBeGreaterThan(
      droughtWithoutWater.carryingCapacity,
    );

    const stormWithSpace = resolveRound(
      state,
      decision("restore-space"),
      "severe-storm",
    );
    const stormWithoutSpace = resolveRound(
      state,
      decision("restore-food"),
      "severe-storm",
    );
    expect(stormWithSpace.carryingCapacity).toBeGreaterThan(
      stormWithoutSpace.carryingCapacity,
    );
  });

  it("derives the action's counterfactual K impact under the same event", () => {
    const state = { ...createEcosystemState(), round: 2 };
    const outcome = resolveRound(
      state,
      {
        round: 3,
        actionId: "protect-water",
        prediction: "decrease",
      },
      "drought",
    );

    expect(calculateActionImpact(outcome)).toEqual({
      resource: "water",
      startingCarryingCapacity: 30,
      startingLimitingFactors: ["food"],
      baseResourceBefore: 40,
      baseResourceAfter: 45,
      carryingCapacityWithoutAction: 25,
      carryingCapacityWithAction: 30,
      carryingCapacityDelta: 5,
      limitingFactorsWithoutAction: ["water"],
      limitingFactorsWithAction: ["food", "water"],
    });
  });

  it("reports zero K impact when another resource remains limiting", () => {
    const state = { ...createEcosystemState(), round: 2 };
    const outcome = resolveRound(
      state,
      {
        round: 3,
        actionId: "protect-water",
        prediction: "remain-stable",
      },
      "immigration",
    );

    expect(calculateActionImpact(outcome)).toMatchObject({
      resource: "water",
      carryingCapacityWithoutAction: 30,
      carryingCapacityWithAction: 30,
      carryingCapacityDelta: 0,
      limitingFactorsWithoutAction: ["food"],
      limitingFactorsWithAction: ["food"],
    });
    expect(
      calculateActionImpact(resolveRound(createEcosystemState(), null, null)),
    ).toBeNull();
  });
});
