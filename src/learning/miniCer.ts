import {
  calculateCapacity,
  classifyPopulationChange,
} from "../simulation/carryingCapacityModel";
import { STEWARDSHIP_ACTIONS } from "../simulation/catalogs";
import type { EventId, ResourceKey, RoundOutcome } from "../simulation/types";

export type ClaimId = "capacity-changed" | "overshoot" | "population-responded";
export type CapacityDirection = "increased" | "decreased" | "stayed-similar";
export type DemographicProcess =
  | "births"
  | "deaths"
  | "immigration"
  | "emigration";
export type MiniCerFeedbackField =
  | "claim"
  | "driver"
  | "capacityDirection"
  | "processes"
  | "populationDirection";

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
  feedback: Partial<Record<MiniCerFeedbackField, string>>;
}

export interface CerEvidencePoint {
  round: number;
  deerPopulation: number;
  carryingCapacity: number;
  actualDirection: "increase" | "decrease" | "remain-stable";
}

export interface MiniCerScaffold {
  baseline: CerEvidencePoint | null;
  stewardship: RoundOutcome | null;
  supportedEvidence: RoundOutcome[];
  drivers: Array<ResourceKey | EventId>;
  positiveProcesses: DemographicProcess[];
  zeroProcesses: DemographicProcess[];
  capacityDirection: CapacityDirection | null;
  populationDirection: "increase" | "decrease" | "remain-stable" | null;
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

export function getCerEvidencePoint(
  outcomes: readonly RoundOutcome[],
  roundNumber: number | null,
): CerEvidencePoint | null {
  if (roundNumber === 0) {
    return {
      round: 0,
      deerPopulation: 30,
      carryingCapacity: 30,
      actualDirection: "remain-stable",
    };
  }
  const outcome = outcomes.find((round) => round.round === roundNumber);
  return outcome
    ? {
        round: outcome.round,
        deerPopulation: outcome.deerAfter,
        carryingCapacity: outcome.carryingCapacity,
        actualDirection: classifyPopulationChange(
          outcome.deerBefore,
          outcome.deerAfter,
        ),
      }
    : null;
}

/** Returns only stewardship rounds that visibly support a chosen claim. */
export function getSupportedStewardshipEvidence(
  outcomes: readonly RoundOutcome[],
  claimId: ClaimId | null,
  baselineRound: number | null,
): RoundOutcome[] {
  const baseline = getCerEvidencePoint(outcomes, baselineRound ?? 2);
  if (!baseline || !claimId) return [];
  return outcomes.filter((round) => {
    if (round.round < 3) return false;
    if (claimId === "capacity-changed") {
      return round.carryingCapacity !== baseline.carryingCapacity;
    }
    if (claimId === "overshoot") {
      return round.deerAfter > round.carryingCapacity;
    }
    return round.deerAfter !== baseline.deerPopulation;
  });
}

export function getPositiveProcesses(
  outcome: RoundOutcome | null,
): DemographicProcess[] {
  if (!outcome) return [];
  const processes: DemographicProcess[] = [];
  if (outcome.demographics.births > 0) processes.push("births");
  if (
    outcome.demographics.naturalDeaths +
      outcome.demographics.densityDeaths +
      outcome.demographics.eventDeaths >
    0
  ) {
    processes.push("deaths");
  }
  if (outcome.demographics.immigration > 0) processes.push("immigration");
  if (outcome.demographics.emigration > 0) processes.push("emigration");
  return processes;
}

export function getMiniCerScaffold(
  outcomes: readonly RoundOutcome[],
  draft: MiniCerDraft,
): MiniCerScaffold {
  const baseline = getCerEvidencePoint(outcomes, draft.baselineRound ?? 2);
  const stewardship = outcomes.find(
    (round) => round.round === draft.stewardshipRound,
  ) ?? null;
  const positiveProcesses = getPositiveProcesses(stewardship);
  const allProcesses: DemographicProcess[] = [
    "births",
    "deaths",
    "immigration",
    "emigration",
  ];
  return {
    baseline,
    stewardship,
    supportedEvidence: getSupportedStewardshipEvidence(
      outcomes,
      draft.claimId,
      draft.baselineRound,
    ),
    drivers:
      stewardship && draft.claimId
        ? getCausalDrivers(stewardship, draft.claimId)
        : [],
    positiveProcesses,
    zeroProcesses: allProcesses.filter(
      (process) => !positiveProcesses.includes(process),
    ),
    capacityDirection:
      baseline && stewardship
        ? stewardship.carryingCapacity > baseline.carryingCapacity
          ? "increased"
          : stewardship.carryingCapacity < baseline.carryingCapacity
            ? "decreased"
            : "stayed-similar"
        : null,
    populationDirection: stewardship
      ? classifyPopulationChange(stewardship.deerBefore, stewardship.deerAfter)
      : null,
  };
}

/**
 * Return only drivers that changed the selected round's K or demographic
 * accounting. This prevents an event from counting merely because it appeared
 * in the round label.
 */
export function getCausalDrivers(
  outcome: RoundOutcome,
  claimId: ClaimId,
): Array<ResourceKey | EventId> {
  const drivers = new Set<ResourceKey | EventId>();
  const eventId = outcome.eventId;
  const decision = outcome.decision;
  const actionResource = decision
    ? STEWARDSHIP_ACTIONS[decision.actionId].resource
    : null;
  const baseWithoutAction = outcome.stateBefore.baseResources;
  const baseWithAction = { ...baseWithoutAction };
  if (actionResource) {
    baseWithAction[actionResource] += 5;
  }

  // Capacity-change evidence needs a resource that changed the resulting K.
  // Overshoot evidence can name the resource that set K. Population-response
  // evidence can name a limiter when density pressure produced deaths.
  for (const resource of outcome.limitingFactors) {
    const changedCapacity = outcome.carryingCapacity !== 30;
    if (
      (claimId === "capacity-changed" && changedCapacity) ||
      claimId === "overshoot" ||
      (claimId === "population-responded" &&
        outcome.demographics.densityDeaths > 0)
    ) {
      drivers.add(resource);
    }
  }

  if (!eventId) return [...drivers];

  const noEventCapacity = calculateCapacity(
    baseWithAction,
    outcome.stateBefore.modifiers,
  ).carryingCapacity;
  const eventChangedCapacity = noEventCapacity !== outcome.carryingCapacity;
  const eventChangedPopulation =
    (eventId === "disease" && outcome.demographics.eventDeaths > 0) ||
    (eventId === "immigration" && outcome.demographics.immigration > 0) ||
    (eventId === "emigration" && outcome.demographics.emigration > 0);
  if (
    (claimId === "capacity-changed" && eventChangedCapacity) ||
    (claimId === "overshoot" && (eventChangedCapacity || eventChangedPopulation)) ||
    (claimId === "population-responded" && eventChangedPopulation)
  ) {
    drivers.add(eventId);
  }

  return [...drivers];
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
      feedback: {},
    };
  }

  const feedback: Partial<Record<MiniCerFeedbackField, string>> = {};
  const claimAvailable = getAvailableClaims(outcomes).includes(draft.claimId);
  const claimMatchesEvidence = getSupportedStewardshipEvidence(
    outcomes,
    draft.claimId,
    draft.baselineRound,
  ).some((round) => round.round === stewardship.round);
  const evidenceValid = claimAvailable && claimMatchesEvidence;
  if (!evidenceValid) {
    feedback.claim =
      "These two graph points do not demonstrate the selected claim. Choose evidence where the claimed change is visible.";
  }

  const actualCapacityDirection: CapacityDirection =
    stewardship.carryingCapacity > baseline.carryingCapacity
      ? "increased"
      : stewardship.carryingCapacity < baseline.carryingCapacity
        ? "decreased"
        : "stayed-similar";
  if (draft.capacityDirection !== actualCapacityDirection) {
    feedback.capacityDirection = `Compare the two K values again: K ${actualCapacityDirection.replace("stayed-similar", "stayed the same")}.`;
  }

  const causalDrivers = getCausalDrivers(stewardship, draft.claimId);
  if (!draft.driver || !causalDrivers.includes(draft.driver)) {
    feedback.driver =
      "Choose a resource or event that actually changed K or the demographic accounting in this round.";
  }

  const expectedProcesses = new Set(getPositiveProcesses(stewardship));
  const selectedProcesses = new Set(draft.processes);
  if (
    selectedProcesses.size !== expectedProcesses.size ||
    [...expectedProcesses].some((process) => !selectedProcesses.has(process))
  ) {
    feedback.processes =
      "Select every process with a value greater than zero in the round record, and only those processes.";
  }

  const actualPopulationDirection = classifyPopulationChange(
    stewardship.deerBefore,
    stewardship.deerAfter,
  );
  if (draft.populationDirection !== actualPopulationDirection) {
    feedback.populationDirection =
      "Compare N before and after. A change of 2 or more is an increase or decrease; −1 to +1 remains near stable.";
  }

  const mismatchCount = Object.keys(feedback).length;
  return {
    complete: true,
    consistent: mismatchCount === 0,
    evidenceValid,
    mismatchCount,
    feedback,
  };
}
