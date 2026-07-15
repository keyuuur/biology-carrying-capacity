import { applyIntervention } from './interventions'
import type {
  CapacityResult,
  EcosystemState,
  InterventionId,
  ResourceKey,
  ResourceLevel,
  ResourceLevels,
  RoundResult,
  RoundTransition,
} from './types'

export const RESOURCE_CAPACITY: Readonly<Record<ResourceLevel, number>> = {
  low: 20,
  medium: 30,
  high: 40,
}

export const INITIAL_RESOURCES: Readonly<ResourceLevels> = {
  food: 'medium',
  water: 'high',
  space: 'high',
}

export const INITIAL_DEER_POPULATION = 30

const RESOURCE_KEYS: readonly ResourceKey[] = ['food', 'water', 'space']

export function getResourceCapacity(level: ResourceLevel): number {
  return RESOURCE_CAPACITY[level]
}

export function calculateCarryingCapacity(resources: ResourceLevels): CapacityResult {
  const capacities = RESOURCE_KEYS.map((resource) => ({
    resource,
    capacity: getResourceCapacity(resources[resource]),
  }))
  const carryingCapacity = Math.min(...capacities.map(({ capacity }) => capacity))

  return {
    carryingCapacity,
    limitingFactors: capacities
      .filter(({ capacity }) => capacity === carryingCapacity)
      .map(({ resource }) => resource),
  }
}

export function createEcosystemState(
  resources: ResourceLevels = { ...INITIAL_RESOURCES },
  deerPopulation = INITIAL_DEER_POPULATION,
  round = 0,
): EcosystemState {
  assertNonNegativeInteger(deerPopulation, 'deerPopulation')
  assertNonNegativeInteger(round, 'round')

  return {
    round,
    resources: { ...resources },
    deerPopulation,
    ...calculateCarryingCapacity(resources),
  }
}

export function calculatePopulationChange(
  deerPopulation: number,
  carryingCapacity: number,
): number {
  assertNonNegativeInteger(deerPopulation, 'deerPopulation')
  assertNonNegativeInteger(carryingCapacity, 'carryingCapacity')

  const gap = carryingCapacity - deerPopulation
  return Math.sign(gap) * Math.ceil(Math.abs(gap) / 2)
}

export function calculateNextPopulation(
  deerPopulation: number,
  carryingCapacity: number,
): number {
  const change = calculatePopulationChange(deerPopulation, carryingCapacity)

  // Clamping keeps future model changes from producing impossible negative populations.
  return Math.max(0, deerPopulation + change)
}

export function runRound(
  state: EcosystemState,
  intervention: InterventionId | null = null,
): RoundTransition {
  const resources = intervention
    ? applyIntervention(state.resources, intervention)
    : { ...state.resources }
  const { carryingCapacity, limitingFactors } = calculateCarryingCapacity(resources)
  const deerAfter = calculateNextPopulation(state.deerPopulation, carryingCapacity)
  const round = state.round + 1

  const result: RoundResult = {
    round,
    resources: { ...resources },
    deerBefore: state.deerPopulation,
    deerChange: deerAfter - state.deerPopulation,
    deerAfter,
    carryingCapacity,
    limitingFactors: [...limitingFactors],
    intervention,
  }

  return {
    result,
    nextState: {
      round,
      resources: { ...resources },
      deerPopulation: deerAfter,
      carryingCapacity,
      limitingFactors: [...limitingFactors],
    },
  }
}

function assertNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer.`)
  }
}
