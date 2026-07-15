import { describe, expect, it } from 'vitest'

import {
  calculateCarryingCapacity,
  calculateNextPopulation,
  calculatePopulationChange,
  createEcosystemState,
  INITIAL_DEER_POPULATION,
  INITIAL_RESOURCES,
  runRound,
} from './carryingCapacityModel'
import type { InterventionId } from './types'

describe('calculateCarryingCapacity', () => {
  it('identifies one limiting factor', () => {
    expect(
      calculateCarryingCapacity({ food: 'low', water: 'high', space: 'medium' }),
    ).toEqual({
      carryingCapacity: 20,
      limitingFactors: ['food'],
    })
  })

  it('reports every resource tied for the minimum', () => {
    expect(
      calculateCarryingCapacity({ food: 'medium', water: 'medium', space: 'high' }),
    ).toEqual({
      carryingCapacity: 30,
      limitingFactors: ['food', 'water'],
    })

    expect(
      calculateCarryingCapacity({ food: 'low', water: 'low', space: 'low' }),
    ).toEqual({
      carryingCapacity: 20,
      limitingFactors: ['food', 'water', 'space'],
    })
  })
})

describe('population movement', () => {
  it('moves halfway toward capacity from below, rounding away from the start', () => {
    expect(calculatePopulationChange(30, 39)).toBe(5)
    expect(calculateNextPopulation(30, 39)).toBe(35)
  })

  it('does not change a population already at capacity', () => {
    expect(calculatePopulationChange(30, 30)).toBe(0)
    expect(calculateNextPopulation(30, 30)).toBe(30)
  })

  it('moves halfway toward capacity from above', () => {
    expect(calculatePopulationChange(30, 21)).toBe(-5)
    expect(calculateNextPopulation(30, 21)).toBe(25)
  })

  it('never overshoots capacity or produces a negative population', () => {
    expect(calculateNextPopulation(20, 21)).toBe(21)
    expect(calculateNextPopulation(21, 20)).toBe(20)
    expect(calculateNextPopulation(1, 0)).toBe(0)
  })
})

describe('scenario rounds', () => {
  it('creates the planned stable starting state', () => {
    expect(createEcosystemState()).toEqual({
      round: 0,
      resources: INITIAL_RESOURCES,
      deerPopulation: INITIAL_DEER_POPULATION,
      carryingCapacity: 30,
      limitingFactors: ['food'],
    })
  })

  it.each([
    ['food-shortage', [30, 25, 22, 21]],
    ['food-restoration', [30, 35, 38, 39]],
    ['mild-drought', [30, 30, 30, 30]],
  ] satisfies [InterventionId, number[]][])('%s produces the expected sequence', (id, expected) => {
    const populations = runInterventionSequence(id)
    expect(populations).toEqual(expected)
  })
})

function runInterventionSequence(intervention: InterventionId): number[] {
  let state = createEcosystemState()
  const populations = [state.deerPopulation]

  for (let index = 0; index < 3; index += 1) {
    const transition = runRound(state, index === 0 ? intervention : null)
    state = transition.nextState
    populations.push(state.deerPopulation)
  }

  return populations
}
