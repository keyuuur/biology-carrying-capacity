import { describe, expect, it } from 'vitest'

import {
  createFutureSheetsPreview,
  createSessionResult,
  previewResultSaver,
  SCENARIO_ID,
  SESSION_RESULT_SCHEMA_VERSION,
  SIMULATION_VERSION,
} from '../learning/resultSchema'
import { createEcosystemState } from './carryingCapacityModel'
import type { RoundResult } from './types'

describe('anonymous session result schema', () => {
  it('creates an empty, versioned session without student identity fields', () => {
    const result = createSessionResult({
      startingState: createEcosystemState(),
      sessionId: 'anonymous-test-session',
      startedAt: '2026-07-09T12:00:00.000Z',
    })

    expect(result).toMatchObject({
      schemaVersion: SESSION_RESULT_SCHEMA_VERSION,
      simulationVersion: SIMULATION_VERSION,
      scenarioId: SCENARIO_ID,
      sessionId: 'anonymous-test-session',
      completionState: 'in-progress',
      completedAt: null,
      rounds: [],
    })
    expect(result).not.toHaveProperty('studentName')
    expect(result).not.toHaveProperty('period')
  })

  it('returns a detached preview without storing or transmitting data', async () => {
    const result = createSessionResult({
      startingState: createEcosystemState(),
      sessionId: 'anonymous-test-session',
    })

    const receipt = await previewResultSaver.save(result)

    expect(receipt).toMatchObject({ status: 'preview-only', saved: false })
    expect(receipt.message).toContain('No data was stored or transmitted')
    expect(receipt.preview).toEqual(result)
    expect(receipt.preview).not.toBe(result)
  })

  it('maps anonymous results to future Sessions and Rounds rows', () => {
    const result = createSessionResult({
      startingState: createEcosystemState(),
      sessionId: 'anonymous-test-session',
      startedAt: '2026-07-09T12:00:00.000Z',
    })
    result.predictions.baseline = 'remain-stable'
    result.predictions.afterIntervention = 'decrease'
    result.intervention = 'food-shortage'

    const round: RoundResult = {
      round: 3,
      resources: { food: 'low', water: 'high', space: 'high' },
      carryingCapacity: 20,
      limitingFactors: ['food'],
      deerBefore: 30,
      deerChange: -5,
      deerAfter: 25,
      intervention: 'food-shortage',
    }
    result.rounds.push(round)

    const preview = createFutureSheetsPreview(result)

    expect(preview.Sessions).toHaveLength(1)
    expect(preview.Sessions[0]).toMatchObject({
      sessionId: 'anonymous-test-session',
      initialDeer: 30,
      finalDeer: 25,
      roundsCompleted: 1,
    })
    expect(preview.Sessions[0]).not.toHaveProperty('studentName')
    expect(preview.Sessions[0]).not.toHaveProperty('period')
    expect(preview.Rounds).toEqual([
      expect.objectContaining({
        sessionId: 'anonymous-test-session',
        round: 3,
        foodLevel: 'low',
        foodCapacity: 20,
        waterCapacity: 40,
        spaceCapacity: 40,
        carryingCapacity: 20,
        deerAfter: 25,
      }),
    ])
  })
})
