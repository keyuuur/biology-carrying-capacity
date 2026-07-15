export type ResourceKey = "food" | "water" | "space";

export type ResourceCapacities = Record<ResourceKey, number>;
export type ResourceModifiers = Record<ResourceKey, number>;

export type PopulationPrediction = "increase" | "decrease" | "remain-stable";

export type StewardshipActionId =
  | "restore-food"
  | "protect-water"
  | "restore-space";

export type EventId =
  | "drought"
  | "severe-storm"
  | "good-growing-season"
  | "disease"
  | "immigration"
  | "emigration";

export type EventClassification =
  | "abiotic-density-independent"
  | "biotic-density-dependent"
  | "population-movement";

export interface CapacityResult {
  effectiveResources: ResourceCapacities;
  carryingCapacity: number;
  limitingFactors: ResourceKey[];
}

export interface EcosystemState {
  round: number;
  baseResources: ResourceCapacities;
  modifiers: ResourceModifiers;
  deerPopulation: number;
}

export interface SeedDescriptor {
  classCode: string;
  seed: number;
  rngAlgorithmVersion: "mulberry32-v1";
}

export interface StewardshipDecision {
  round: number;
  actionId: StewardshipActionId;
  prediction: PopulationPrediction;
}

export interface DemographicAccounting {
  births: number;
  naturalDeaths: number;
  densityDeaths: number;
  eventDeaths: number;
  immigration: number;
  emigration: number;
}

export interface RoundOutcome {
  round: number;
  stateBefore: EcosystemState;
  decision: StewardshipDecision | null;
  eventId: EventId | null;
  effectiveResources: ResourceCapacities;
  carryingCapacity: number;
  limitingFactors: ResourceKey[];
  demographics: DemographicAccounting;
  deerBefore: number;
  deerAfter: number;
  stateAfter: EcosystemState;
}
