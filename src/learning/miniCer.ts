import { classifyPopulationChange } from "../simulation/carryingCapacityModel";
import type { EventId, ResourceKey, RoundOutcome } from "../simulation/types";

export type ClaimId = "capacity-changed" | "overshoot" | "population-responded";
export type CapacityDirection = "increased" | "decreased" | "stayed-similar";
export type DemographicProcess =
  | "births"
  | "deaths"
  | "immigration"
  | "emigration";

export interface MiniCerDraft {
  claimId: ClaimId | null;
  baselineRound: number | null;
  stewardshipRound: number | null;
  driver: ResourceKey | EventId | null;
  capacityDirection: CapacityDirection | null;
  processes: DemographicProcess[];
  populationDirection: "increase" | "decrease" | "remain-stable" | null;
  explanation: string;
}

export interface MiniCerValidation {
  complete: boolean;
  consistent: boolean;
  evidenceValid: boolean;
  mismatchCount: number;
}

export const CLAIM_LABELS: Record<ClaimId, string> = {
  "capacity-changed": "Changing a limiting resource changed carrying capacity.",
  overshoot: "The deer population temporarily exceeded carrying capacity.",
  "population-responded":
    "Births, deaths, or movement changed the population over time.",
};

export function createMiniCerDraft(): MiniCerDraft {
  return {
    claimId: null,
    baselineRound: null,
    stewardshipRound: null,
    driver: null,
    capacityDirection: null,
    processes: [],
    populationDirection: null,
    explanation: "",
  };
}

export function getAvailableClaims(
  outcomes: readonly RoundOutcome[],
): ClaimId[] {
  const baselineK =
    outcomes.find((round) => round.round === 2)?.carryingCapacity ?? 30;
  const stewardship = outcomes.filter((round) => round.round >= 3);
  const available: ClaimId[] = ["population-responded"];
  if (stewardship.some((round) => round.carryingCapacity !== baselineK)) {
    available.unshift("capacity-changed");
  }
  if (stewardship.some((round) => round.deerAfter > round.carryingCapacity)) {
    available.push("overshoot");
  }
  return available;
}

export function validateMiniCer(
  draft: MiniCerDraft,
  outcomes: readonly RoundOutcome[],
): MiniCerValidation {
  const baseline =
    draft.baselineRound === 0
      ? { round: 0, carryingCapacity: 30, deerAfter: 30 }
      : outcomes.find((round) => round.round === draft.baselineRound);
  const stewardship = outcomes.find(
    (round) => round.round === draft.stewardshipRound,
  );
  const explanationLength = draft.explanation.trim().length;
  const complete = Boolean(
    draft.claimId &&
      baseline &&
      baseline.round <= 2 &&
      stewardship &&
      stewardship.round >= 3 &&
      draft.driver &&
      draft.capacityDirection &&
      draft.processes.length &&
      draft.populationDirection &&
      explanationLength >= 20 &&
      explanationLength <= 400,
  );
  if (!complete || !baseline || !stewardship || !draft.claimId) {
    return {
      complete,
      consistent: false,
      evidenceValid: false,
      mismatchCount: complete ? 1 : 4,
    };
  }
  const selectedDriver = draft.driver;
  if (!selectedDriver)
    return {
      complete: false,
      consistent: false,
      evidenceValid: false,
      mismatchCount: 4,
    };

  let mismatchCount = 0;
  const claimAvailable = getAvailableClaims(outcomes).includes(draft.claimId);
  if (!claimAvailable) mismatchCount += 1;

  const claimMatchesEvidence =
    draft.claimId === "capacity-changed"
      ? stewardship.carryingCapacity !== baseline.carryingCapacity
      : draft.claimId === "overshoot"
        ? stewardship.deerAfter > stewardship.carryingCapacity
        : stewardship.deerAfter !== baseline.deerAfter;
  if (!claimMatchesEvidence) mismatchCount += 1;
  const evidenceValid = claimAvailable && claimMatchesEvidence;

  const actualCapacityDirection: CapacityDirection =
    stewardship.carryingCapacity > baseline.carryingCapacity
      ? "increased"
      : stewardship.carryingCapacity < baseline.carryingCapacity
        ? "decreased"
        : "stayed-similar";
  if (draft.capacityDirection !== actualCapacityDirection) mismatchCount += 1;

  const validDrivers = new Set<ResourceKey | EventId>([
    ...stewardship.limitingFactors,
    ...(stewardship.eventId ? [stewardship.eventId] : []),
  ]);
  if (!validDrivers.has(selectedDriver)) mismatchCount += 1;

  const expectedProcesses = new Set<DemographicProcess>();
  if (stewardship.demographics.births > 0) expectedProcesses.add("births");
  if (
    stewardship.demographics.naturalDeaths +
      stewardship.demographics.densityDeaths +
      stewardship.demographics.eventDeaths >
    0
  )
    expectedProcesses.add("deaths");
  if (stewardship.demographics.immigration > 0)
    expectedProcesses.add("immigration");
  if (stewardship.demographics.emigration > 0)
    expectedProcesses.add("emigration");
  const selectedProcesses = new Set(draft.processes);
  if (
    selectedProcesses.size !== expectedProcesses.size ||
    [...expectedProcesses].some((process) => !selectedProcesses.has(process))
  )
    mismatchCount += 1;

  if (
    draft.populationDirection !==
    classifyPopulationChange(stewardship.deerBefore, stewardship.deerAfter)
  )
    mismatchCount += 1;

  return {
    complete: true,
    consistent: mismatchCount === 0,
    evidenceValid,
    mismatchCount,
  };
}
