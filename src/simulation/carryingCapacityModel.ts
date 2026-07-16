import { HABITAT_EVENTS, STEWARDSHIP_ACTIONS } from "./catalogs";
import type {
  CapacityResult,
  DemographicAccounting,
  EcosystemState,
  EventId,
  ResourceCapacities,
  ResourceKey,
  ResourceModifiers,
  RoundOutcome,
  StewardshipDecision,
} from "./types";

export const INITIAL_BASE_RESOURCES: Readonly<ResourceCapacities> = {
  food: 30,
  water: 40,
  space: 40,
};

export const EMPTY_MODIFIERS: Readonly<ResourceModifiers> = {
  food: 0,
  water: 0,
  space: 0,
};

export const INITIAL_DEER_POPULATION = 30;
export const RESOURCE_KEYS: readonly ResourceKey[] = ["food", "water", "space"];

export interface ActionImpact {
  resource: ResourceKey;
  startingCarryingCapacity: number;
  startingLimitingFactors: ResourceKey[];
  baseResourceBefore: number;
  baseResourceAfter: number;
  carryingCapacityWithoutAction: number;
  carryingCapacityWithAction: number;
  carryingCapacityDelta: number;
  limitingFactorsWithoutAction: ResourceKey[];
  limitingFactorsWithAction: ResourceKey[];
}

export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5);
}

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function createEcosystemState(): EcosystemState {
  return {
    round: 0,
    baseResources: { ...INITIAL_BASE_RESOURCES },
    modifiers: { ...EMPTY_MODIFIERS },
    deerPopulation: INITIAL_DEER_POPULATION,
  };
}

export function calculateCapacity(
  baseResources: ResourceCapacities,
  modifiers: ResourceModifiers,
): CapacityResult {
  const effectiveResources = Object.fromEntries(
    RESOURCE_KEYS.map((resource) => [
      resource,
      clamp(
        baseResources[resource] + clamp(modifiers[resource], -20, 20),
        10,
        50,
      ),
    ]),
  ) as ResourceCapacities;
  const carryingCapacity = Math.min(
    ...RESOURCE_KEYS.map((key) => effectiveResources[key]),
  );

  return {
    effectiveResources,
    carryingCapacity,
    limitingFactors: RESOURCE_KEYS.filter(
      (resource) => effectiveResources[resource] === carryingCapacity,
    ),
  };
}

export function calculateDemographics(
  population: number,
  carryingCapacity: number,
  eventId: EventId | null,
): DemographicAccounting {
  const births = roundHalfUp(0.3 * population);
  const rawNaturalDeaths = roundHalfUp(0.05 * population);
  const rawBaselineDeaths = roundHalfUp(
    0.05 * population + (0.25 * population * population) / carryingCapacity,
  );
  const immigration = eventId === "immigration" ? 5 : 0;
  const available = population + births + immigration;
  const baselineDeaths = Math.min(rawBaselineDeaths, available);
  const naturalDeaths = Math.min(rawNaturalDeaths, baselineDeaths);
  const densityDeaths = baselineDeaths - naturalDeaths;
  const rawEventDeaths =
    eventId === "disease"
      ? roundHalfUp(0.08 * population * (population / carryingCapacity))
      : 0;
  const eventDeaths = Math.min(rawEventDeaths, available - baselineDeaths);
  const rawEmigration = eventId === "emigration" ? 5 : 0;
  const emigration = Math.min(
    rawEmigration,
    available - baselineDeaths - eventDeaths,
  );

  return {
    births,
    naturalDeaths,
    densityDeaths,
    eventDeaths,
    immigration,
    emigration,
  };
}

function applyAction(
  resources: ResourceCapacities,
  decision: StewardshipDecision | null,
): ResourceCapacities {
  if (!decision) return { ...resources };
  const resource = STEWARDSHIP_ACTIONS[decision.actionId].resource;
  if (resources[resource] >= 50) {
    throw new RangeError(`${resource} capacity is already at its maximum.`);
  }
  return { ...resources, [resource]: clamp(resources[resource] + 5, 10, 50) };
}

function applyEvent(
  modifiers: ResourceModifiers,
  eventId: EventId | null,
): ResourceModifiers {
  const next = { ...modifiers };
  if (eventId === "drought") next.water = clamp(next.water - 15, -20, 20);
  if (eventId === "severe-storm") next.space = clamp(next.space - 15, -20, 20);
  if (eventId === "good-growing-season")
    next.food = clamp(next.food + 10, -20, 20);
  return next;
}

export function decayModifiers(
  modifiers: ResourceModifiers,
): ResourceModifiers {
  return Object.fromEntries(
    RESOURCE_KEYS.map((resource) => {
      const value = modifiers[resource];
      const decayed =
        value > 0 ? Math.max(0, value - 5) : Math.min(0, value + 5);
      return [resource, decayed];
    }),
  ) as ResourceModifiers;
}

export function resolveRound(
  state: EcosystemState,
  decision: StewardshipDecision | null,
  eventId: EventId | null,
): RoundOutcome {
  const round = state.round + 1;
  const isBaseline = round <= 2;
  if (isBaseline && (decision || eventId)) {
    throw new RangeError("Baseline rounds cannot include an action or event.");
  }
  if (!isBaseline && (!decision || !eventId)) {
    throw new RangeError(
      "Stewardship rounds require an action and a revealed event.",
    );
  }
  if (decision && decision.round !== round) {
    throw new RangeError(
      "The stewardship decision does not match the expected round.",
    );
  }
  if (eventId) void HABITAT_EVENTS[eventId];

  const stateBefore = structuredClone(state);
  const baseResources = applyAction(state.baseResources, decision);
  const activeModifiers = applyEvent(state.modifiers, eventId);
  const capacity = calculateCapacity(baseResources, activeModifiers);
  const demographics = calculateDemographics(
    state.deerPopulation,
    capacity.carryingCapacity,
    eventId,
  );
  const baselineDeaths =
    demographics.naturalDeaths + demographics.densityDeaths;
  const deerAfter = Math.max(
    0,
    state.deerPopulation +
      demographics.births +
      demographics.immigration -
      baselineDeaths -
      demographics.eventDeaths -
      demographics.emigration,
  );
  const stateAfter: EcosystemState = {
    round,
    baseResources,
    modifiers: decayModifiers(activeModifiers),
    deerPopulation: deerAfter,
  };

  return {
    round,
    stateBefore,
    decision: decision ? { ...decision } : null,
    eventId,
    effectiveResources: capacity.effectiveResources,
    carryingCapacity: capacity.carryingCapacity,
    limitingFactors: [...capacity.limitingFactors],
    demographics,
    deerBefore: state.deerPopulation,
    deerAfter,
    stateAfter,
  };
}

/**
 * Replays only the capacity side of a completed stewardship round so learning
 * feedback can compare the chosen action with the same event and no action.
 * This is derived data and deliberately does not become part of RoundOutcome.
 */
export function calculateActionImpact(
  outcome: RoundOutcome,
): ActionImpact | null {
  if (!outcome.decision || !outcome.eventId) return null;

  const resource = STEWARDSHIP_ACTIONS[outcome.decision.actionId].resource;
  const startingCapacity = calculateCapacity(
    outcome.stateBefore.baseResources,
    outcome.stateBefore.modifiers,
  );
  const modifiersWithEvent = applyEvent(
    outcome.stateBefore.modifiers,
    outcome.eventId,
  );
  const withoutAction = calculateCapacity(
    outcome.stateBefore.baseResources,
    modifiersWithEvent,
  );
  const resourcesWithAction = applyAction(
    outcome.stateBefore.baseResources,
    outcome.decision,
  );
  const withAction = calculateCapacity(resourcesWithAction, modifiersWithEvent);

  return {
    resource,
    startingCarryingCapacity: startingCapacity.carryingCapacity,
    startingLimitingFactors: [...startingCapacity.limitingFactors],
    baseResourceBefore: outcome.stateBefore.baseResources[resource],
    baseResourceAfter: resourcesWithAction[resource],
    carryingCapacityWithoutAction: withoutAction.carryingCapacity,
    carryingCapacityWithAction: withAction.carryingCapacity,
    carryingCapacityDelta:
      withAction.carryingCapacity - withoutAction.carryingCapacity,
    limitingFactorsWithoutAction: [...withoutAction.limitingFactors],
    limitingFactorsWithAction: [...withAction.limitingFactors],
  };
}

export function classifyPopulationChange(before: number, after: number) {
  const change = after - before;
  if (change >= 2) return "increase" as const;
  if (change <= -2) return "decrease" as const;
  return "remain-stable" as const;
}
