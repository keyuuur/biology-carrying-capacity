import type { MiniCerValidation } from "./miniCer";
import type {
  EcosystemState,
  EventId,
  RoundOutcome,
} from "../simulation/types";

export type DimensionStatus = "strong" | "developing" | "needs-attention";
export type OverallResilience =
  | "resilient"
  | "recovering"
  | "needs-another-strategy";

export interface ResilienceDimension {
  id: "balance" | "foundation" | "recovery" | "evidence";
  title: string;
  status: DimensionStatus;
  detail: string;
}

export interface ResilienceSummary {
  overall: OverallResilience;
  dimensions: ResilienceDimension[];
}

const HARMFUL_EVENTS = new Set<EventId>(["drought", "severe-storm", "disease"]);

export function calculateResilience(
  outcomes: readonly RoundOutcome[],
  _finalState: EcosystemState,
  cer: MiniCerValidation,
): ResilienceSummary {
  const stewardship = outcomes.filter((round) => round.round >= 3);
  const balancedRounds = stewardship.filter(
    (round) =>
      Math.abs(round.deerAfter - round.carryingCapacity) <=
      Math.max(2, 0.15 * round.carryingCapacity),
  ).length;
  const balanceStatus: DimensionStatus =
    balancedRounds >= 5
      ? "strong"
      : balancedRounds >= 3
        ? "developing"
        : "needs-attention";

  const strongFoundationRounds = stewardship.filter(
    (round) => Math.min(...Object.values(round.stateAfter.baseResources)) >= 40,
  ).length;
  const foundationStatus: DimensionStatus =
    strongFoundationRounds >= 5
      ? "strong"
      : strongFoundationRounds >= 3
        ? "developing"
        : "needs-attention";

  const eligibleShocks = stewardship.filter(
    (round) =>
      round.round <= 7 && round.eventId && HARMFUL_EVENTS.has(round.eventId),
  );
  const recoveredShocks = eligibleShocks.filter((round) => {
    const next = stewardship.find(
      (candidate) => candidate.round === round.round + 1,
    );
    return Boolean(
      next &&
        Math.abs(next.deerAfter - next.carryingCapacity) <
          Math.abs(round.deerAfter - round.carryingCapacity),
    );
  }).length;
  const recoveryRate = eligibleShocks.length
    ? recoveredShocks / eligibleShocks.length
    : 0;
  const recoveryStatus: DimensionStatus =
    recoveryRate >= 0.75
      ? "strong"
      : recoveryRate >= 0.5
        ? "developing"
        : "needs-attention";

  const evidenceStatus: DimensionStatus = cer.consistent
    ? "strong"
    : cer.complete && cer.evidenceValid && cer.mismatchCount === 1
      ? "developing"
      : "needs-attention";

  const dimensions: ResilienceDimension[] = [
    {
      id: "balance",
      title: "Population–capacity balance",
      status: balanceStatus,
      detail: `${balancedRounds} of 6 stewardship rounds ended near carrying capacity.`,
    },
    {
      id: "foundation",
      title: "Habitat foundation",
      status: foundationStatus,
      detail: `${strongFoundationRounds} of 6 stewardship rounds had a permanent base habitat capacity of at least 40 before seasonal effects.`,
    },
    {
      id: "recovery",
      title: "Shock recovery",
      status: recoveryStatus,
      detail: `${recoveredShocks} of ${eligibleShocks.length} harmful events with a following round had a smaller population–capacity gap next round. The next action and event also affected that indicator.`,
    },
    {
      id: "evidence",
      title: "Evidence use",
      status: evidenceStatus,
      detail: cer.consistent
        ? "The selected evidence and structured explanation agree with the model record."
        : "Review how the selected event, K, and demographic processes connect.",
    },
  ];

  const strongCount = dimensions.filter(
    (item) => item.status === "strong",
  ).length;
  const attentionCount = dimensions.filter(
    (item) => item.status === "needs-attention",
  ).length;
  const overall: OverallResilience =
    attentionCount >= 2
      ? "needs-another-strategy"
      : strongCount >= 2 && attentionCount <= 1
        ? "resilient"
        : "recovering";

  return { overall, dimensions };
}
