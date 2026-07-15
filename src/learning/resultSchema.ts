import type {
  EcosystemState,
  InterventionId,
  PopulationPrediction,
  RoundResult,
} from '../simulation/types'
import { getResourceCapacity } from '../simulation/carryingCapacityModel'

export const SESSION_RESULT_SCHEMA_VERSION = '1.0.0'
export const SIMULATION_VERSION = '1.0.0'
export const SCENARIO_ID = 'deer-carrying-capacity-v1'

export type SessionCompletionState = 'in-progress' | 'complete'

export interface GraphEvidencePoint {
  phase: 'pre-intervention' | 'post-intervention'
  round: number
  deerPopulation: number
}

export interface CerResponse {
  claim: string
  evidence: string[]
  reasoning: string
}

export interface SessionResult {
  schemaVersion: typeof SESSION_RESULT_SCHEMA_VERSION
  simulationVersion: typeof SIMULATION_VERSION
  scenarioId: typeof SCENARIO_ID
  sessionId: string
  startedAt: string
  completedAt: string | null
  completionState: SessionCompletionState
  startingState: EcosystemState
  predictions: {
    baseline: PopulationPrediction | null
    afterIntervention: PopulationPrediction | null
  }
  intervention: InterventionId | null
  rounds: RoundResult[]
  selectedGraphEvidence: {
    preIntervention: GraphEvidencePoint | null
    postIntervention: GraphEvidencePoint | null
  }
  graphInterpretation: string
  cer: CerResponse
}

export interface CreateSessionResultOptions {
  startingState: EcosystemState
  sessionId?: string
  startedAt?: string
}

export function createSessionResult({
  startingState,
  sessionId = createAnonymousSessionId(),
  startedAt = new Date().toISOString(),
}: CreateSessionResultOptions): SessionResult {
  return {
    schemaVersion: SESSION_RESULT_SCHEMA_VERSION,
    simulationVersion: SIMULATION_VERSION,
    scenarioId: SCENARIO_ID,
    sessionId,
    startedAt,
    completedAt: null,
    completionState: 'in-progress',
    startingState: structuredClone(startingState),
    predictions: {
      baseline: null,
      afterIntervention: null,
    },
    intervention: null,
    rounds: [],
    selectedGraphEvidence: {
      preIntervention: null,
      postIntervention: null,
    },
    graphInterpretation: '',
    cer: {
      claim: '',
      evidence: [],
      reasoning: '',
    },
  }
}

export function createAnonymousSessionId(): string {
  return `anonymous-${crypto.randomUUID()}`
}

export interface ResultSaveReceipt {
  status: 'preview-only' | 'saved'
  saved: boolean
  message: string
  preview?: SessionResult
}

export interface PreviewSaveReceipt extends ResultSaveReceipt {
  status: 'preview-only'
  saved: false
  preview: SessionResult
}

export interface ResultSaver {
  save(result: SessionResult): Promise<ResultSaveReceipt>
}

export const previewResultSaver = {
  async save(result: SessionResult): Promise<PreviewSaveReceipt> {
    return {
      status: 'preview-only',
      saved: false,
      message: 'Preview only. No data was stored or transmitted.',
      preview: structuredClone(result),
    }
  },
} satisfies ResultSaver

export interface SessionSheetRow {
  schemaVersion: string
  simulationVersion: string
  sessionId: string
  scenarioId: string
  startedAt: string
  completedAt: string | null
  completed: boolean
  intervention: InterventionId | null
  baselinePrediction: PopulationPrediction | null
  afterInterventionPrediction: PopulationPrediction | null
  initialDeer: number
  finalDeer: number
  roundsCompleted: number
  graphInterpretation: string
  claim: string
  evidenceJson: string
  reasoning: string
}

export interface RoundSheetRow {
  sessionId: string
  round: number
  foodLevel: string
  waterLevel: string
  spaceLevel: string
  foodCapacity: number
  waterCapacity: number
  spaceCapacity: number
  carryingCapacity: number
  limitingFactorsJson: string
  deerBefore: number
  deerChange: number
  deerAfter: number
  intervention: InterventionId | null
}

export interface FutureSheetsPreview {
  Sessions: SessionSheetRow[]
  Rounds: RoundSheetRow[]
}

export function createFutureSheetsPreview(
  result: SessionResult,
): FutureSheetsPreview {
  const finalRound = result.rounds.at(-1)

  return {
    Sessions: [
      {
        schemaVersion: result.schemaVersion,
        simulationVersion: result.simulationVersion,
        sessionId: result.sessionId,
        scenarioId: result.scenarioId,
        startedAt: result.startedAt,
        completedAt: result.completedAt,
        completed: result.completionState === 'complete',
        intervention: result.intervention,
        baselinePrediction: result.predictions.baseline,
        afterInterventionPrediction: result.predictions.afterIntervention,
        initialDeer: result.startingState.deerPopulation,
        finalDeer: finalRound?.deerAfter ?? result.startingState.deerPopulation,
        roundsCompleted: result.rounds.length,
        graphInterpretation: result.graphInterpretation,
        claim: result.cer.claim,
        evidenceJson: JSON.stringify(result.cer.evidence),
        reasoning: result.cer.reasoning,
      },
    ],
    Rounds: result.rounds.map((round) => ({
      sessionId: result.sessionId,
      round: round.round,
      foodLevel: round.resources.food,
      waterLevel: round.resources.water,
      spaceLevel: round.resources.space,
      foodCapacity: getResourceCapacity(round.resources.food),
      waterCapacity: getResourceCapacity(round.resources.water),
      spaceCapacity: getResourceCapacity(round.resources.space),
      carryingCapacity: round.carryingCapacity,
      limitingFactorsJson: JSON.stringify(round.limitingFactors),
      deerBefore: round.deerBefore,
      deerChange: round.deerChange,
      deerAfter: round.deerAfter,
      intervention: round.intervention,
    })),
  }
}
