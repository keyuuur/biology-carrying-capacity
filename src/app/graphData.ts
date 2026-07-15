import type { EventId, RoundOutcome } from "../simulation/types";

export interface PopulationGraphPoint {
  round: number;
  deerPopulation: number;
  carryingCapacity: number;
  eventId: EventId | null;
}

export function buildGraphPoints(
  outcomes: readonly RoundOutcome[],
): PopulationGraphPoint[] {
  return [
    { round: 0, deerPopulation: 30, carryingCapacity: 30, eventId: null },
    ...outcomes.map((outcome) => ({
      round: outcome.round,
      deerPopulation: outcome.deerAfter,
      carryingCapacity: outcome.carryingCapacity,
      eventId: outcome.eventId,
    })),
  ];
}
