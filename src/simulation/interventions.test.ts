import { describe, expect, it } from 'vitest'

import { applyIntervention, getIntervention, INTERVENTION_LIST } from './interventions'
import { INITIAL_RESOURCES } from './carryingCapacityModel'

describe('interventions', () => {
  it('defines the three planned choices', () => {
    expect(INTERVENTION_LIST.map(({ id }) => id)).toEqual([
      'food-shortage',
      'food-restoration',
      'mild-drought',
    ])
  })

  it.each([
    ['food-shortage', { food: 'low', water: 'high', space: 'high' }],
    ['food-restoration', { food: 'high', water: 'high', space: 'high' }],
    ['mild-drought', { food: 'medium', water: 'medium', space: 'high' }],
  ] as const)('applies %s without mutating the original resources', (id, expected) => {
    const resources = { ...INITIAL_RESOURCES }

    expect(applyIntervention(resources, id)).toEqual(expected)
    expect(resources).toEqual(INITIAL_RESOURCES)
  })

  it('keeps the intended before and after levels explicit', () => {
    expect(getIntervention('food-shortage')).toMatchObject({ from: 'medium', to: 'low' })
    expect(getIntervention('food-restoration')).toMatchObject({ from: 'medium', to: 'high' })
    expect(getIntervention('mild-drought')).toMatchObject({ from: 'high', to: 'medium' })
  })
})
