import { describe, expect, it } from 'vitest'
import { missionReducer, createMissionState, canRunRound } from './missionState'

describe('missionReducer', () => {
  it('requires a baseline prediction before entering the habitat', () => {
    const initial = createMissionState()
    expect(missionReducer(initial, { type: 'start-mission' })).toBe(initial)

    const predicted = missionReducer(initial, {
      type: 'set-baseline-prediction',
      prediction: 'remain-stable',
    })
    expect(missionReducer(predicted, { type: 'start-mission' }).phase).toBe(
      'simulation',
    )
  })

  it('locks round three until an event and prediction are selected', () => {
    let state = createMissionState()
    state = missionReducer(state, {
      type: 'set-baseline-prediction',
      prediction: 'remain-stable',
    })
    state = missionReducer(state, { type: 'start-mission' })
    state = missionReducer(state, { type: 'run-round' })
    state = missionReducer(state, { type: 'run-round' })

    expect(state.ecosystem.round).toBe(2)
    expect(canRunRound(state)).toBe(false)

    state = missionReducer(state, {
      type: 'choose-intervention',
      intervention: 'food-shortage',
    })
    state = missionReducer(state, {
      type: 'set-intervention-prediction',
      prediction: 'decrease',
    })

    expect(canRunRound(state)).toBe(true)
  })

  it('keeps the prediction when the selected event card is tapped again', () => {
    let state = createMissionState()
    state = missionReducer(state, {
      type: 'set-baseline-prediction',
      prediction: 'remain-stable',
    })
    state = missionReducer(state, { type: 'start-mission' })
    state = missionReducer(state, { type: 'run-round' })
    state = missionReducer(state, { type: 'run-round' })
    state = missionReducer(state, {
      type: 'choose-intervention',
      intervention: 'food-shortage',
    })
    state = missionReducer(state, {
      type: 'set-intervention-prediction',
      prediction: 'decrease',
    })

    const sameSelection = missionReducer(state, {
      type: 'choose-intervention',
      intervention: 'food-shortage',
    })

    expect(sameSelection).toBe(state)
    expect(sameSelection.session.predictions.afterIntervention).toBe('decrease')
  })

  it('runs exactly five rounds and enters the CER phase', () => {
    let state = createMissionState()
    state = missionReducer(state, {
      type: 'set-baseline-prediction',
      prediction: 'remain-stable',
    })
    state = missionReducer(state, { type: 'start-mission' })
    state = missionReducer(state, { type: 'run-round' })
    state = missionReducer(state, { type: 'run-round' })
    state = missionReducer(state, {
      type: 'choose-intervention',
      intervention: 'food-shortage',
    })
    state = missionReducer(state, {
      type: 'set-intervention-prediction',
      prediction: 'decrease',
    })
    state = missionReducer(state, { type: 'run-round' })
    state = missionReducer(state, { type: 'run-round' })
    state = missionReducer(state, { type: 'run-round' })

    expect(state.ecosystem.round).toBe(5)
    expect(state.ecosystem.deerPopulation).toBe(21)
    expect(state.phase).toBe('cer')
    expect(missionReducer(state, { type: 'run-round' })).toBe(state)
  })

  it('resets the guided mission to a fresh anonymous session', () => {
    const initial = createMissionState()
    const restarted = missionReducer(initial, { type: 'restart' })

    expect(restarted.phase).toBe('briefing')
    expect(restarted.ecosystem.round).toBe(0)
    expect(restarted.ecosystem.deerPopulation).toBe(30)
    expect(restarted.session.rounds).toEqual([])
    expect(restarted.session.sessionId).not.toBe(initial.session.sessionId)
  })
})
