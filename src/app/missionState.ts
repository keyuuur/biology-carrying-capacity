import {
  createSessionResult,
  type GraphEvidencePoint,
  type SessionResult,
} from '../learning/resultSchema'
import {
  createEcosystemState,
  runRound,
} from '../simulation/carryingCapacityModel'
import type {
  EcosystemState,
  InterventionId,
  PopulationPrediction,
} from '../simulation/types'

export type MissionPhase =
  | 'briefing'
  | 'simulation'
  | 'cer'
  | 'results'
  | 'sandbox'

export interface MissionState {
  phase: MissionPhase
  ecosystem: EcosystemState
  session: SessionResult
}

export type MissionAction =
  | { type: 'set-baseline-prediction'; prediction: PopulationPrediction }
  | { type: 'start-mission' }
  | { type: 'choose-intervention'; intervention: InterventionId }
  | { type: 'set-intervention-prediction'; prediction: PopulationPrediction }
  | { type: 'run-round' }
  | { type: 'select-evidence'; point: GraphEvidencePoint }
  | { type: 'set-interpretation'; value: string }
  | { type: 'set-claim'; value: string }
  | { type: 'set-reasoning'; value: string }
  | { type: 'complete-mission'; completedAt?: string }
  | { type: 'open-sandbox' }
  | { type: 'return-to-results' }
  | { type: 'restart' }

export function createMissionState(): MissionState {
  const ecosystem = createEcosystemState()

  return {
    phase: 'briefing',
    ecosystem,
    session: createSessionResult({ startingState: ecosystem }),
  }
}

export function missionReducer(
  state: MissionState,
  action: MissionAction,
): MissionState {
  switch (action.type) {
    case 'set-baseline-prediction':
      return updateSession(state, {
        ...state.session,
        predictions: {
          ...state.session.predictions,
          baseline: action.prediction,
        },
      })

    case 'start-mission':
      return state.phase === 'briefing' && state.session.predictions.baseline
        ? { ...state, phase: 'simulation' }
        : state

    case 'choose-intervention':
      if (
        state.phase !== 'simulation' ||
        state.ecosystem.round !== 2 ||
        state.session.intervention === action.intervention
      ) {
        return state
      }

      return updateSession(state, {
        ...state.session,
        intervention: action.intervention,
        predictions: {
          ...state.session.predictions,
          afterIntervention: null,
        },
      })

    case 'set-intervention-prediction':
      return state.phase === 'simulation' && state.ecosystem.round === 2
        ? updateSession(state, {
            ...state.session,
            predictions: {
              ...state.session.predictions,
              afterIntervention: action.prediction,
            },
          })
        : state

    case 'run-round': {
      if (!canRunRound(state)) {
        return state
      }

      const intervention =
        state.ecosystem.round === 2 ? state.session.intervention : null
      const transition = runRound(state.ecosystem, intervention)
      const nextRoundResults = [...state.session.rounds, transition.result]

      return {
        ...state,
        phase: transition.nextState.round === 5 ? 'cer' : 'simulation',
        ecosystem: transition.nextState,
        session: {
          ...state.session,
          rounds: nextRoundResults,
        },
      }
    }

    case 'select-evidence': {
      if (state.phase !== 'cer') {
        return state
      }

      const selectedGraphEvidence =
        action.point.phase === 'pre-intervention'
          ? {
              ...state.session.selectedGraphEvidence,
              preIntervention: action.point,
            }
          : {
              ...state.session.selectedGraphEvidence,
              postIntervention: action.point,
            }

      return updateSession(state, {
        ...state.session,
        selectedGraphEvidence,
      })
    }

    case 'set-interpretation':
      return updateSession(state, {
        ...state.session,
        graphInterpretation: action.value,
      })

    case 'set-claim':
      return updateSession(state, {
        ...state.session,
        cer: { ...state.session.cer, claim: action.value },
      })

    case 'set-reasoning':
      return updateSession(state, {
        ...state.session,
        cer: { ...state.session.cer, reasoning: action.value },
      })

    case 'complete-mission': {
      if (!canCompleteMission(state)) {
        return state
      }

      const pre = state.session.selectedGraphEvidence.preIntervention
      const post = state.session.selectedGraphEvidence.postIntervention
      const evidence = [
        `Round ${pre?.round}: ${pre?.deerPopulation} deer`,
        `Round ${post?.round}: ${post?.deerPopulation} deer`,
      ]

      return {
        ...state,
        phase: 'results',
        session: {
          ...state.session,
          completionState: 'complete',
          completedAt: action.completedAt ?? new Date().toISOString(),
          cer: { ...state.session.cer, evidence },
        },
      }
    }

    case 'open-sandbox':
      return state.phase === 'results' ? { ...state, phase: 'sandbox' } : state

    case 'return-to-results':
      return state.phase === 'sandbox' ? { ...state, phase: 'results' } : state

    case 'restart':
      return createMissionState()
  }
}

export function canRunRound(state: MissionState): boolean {
  if (state.phase !== 'simulation' || state.ecosystem.round >= 5) {
    return false
  }

  if (state.ecosystem.round === 2) {
    return Boolean(
      state.session.intervention &&
        state.session.predictions.afterIntervention,
    )
  }

  return true
}

export function canCompleteMission(state: MissionState): boolean {
  const { selectedGraphEvidence, graphInterpretation, cer } = state.session

  return Boolean(
    state.phase === 'cer' &&
      selectedGraphEvidence.preIntervention &&
      selectedGraphEvidence.postIntervention &&
      graphInterpretation.trim().length >= 10 &&
      cer.claim.trim().length >= 10 &&
      cer.reasoning.trim().length >= 10,
  )
}

function updateSession(
  state: MissionState,
  session: SessionResult,
): MissionState {
  return { ...state, session }
}
