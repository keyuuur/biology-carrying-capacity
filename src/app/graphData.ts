import type { EcosystemState, RoundResult } from '../simulation/types'
import type { PopulationGraphPoint } from '../ui/PopulationGraph'

export function buildGraphPoints(
  startingState: EcosystemState,
  rounds: readonly RoundResult[],
): PopulationGraphPoint[] {
  return [
    {
      round: 0,
      deerPopulation: startingState.deerPopulation,
      carryingCapacity: startingState.carryingCapacity,
    },
    ...rounds.map((round) => ({
      round: round.round,
      deerPopulation: round.deerAfter,
      carryingCapacity: round.carryingCapacity,
    })),
  ]
}
