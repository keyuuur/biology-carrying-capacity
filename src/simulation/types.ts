export type ResourceKey = 'food' | 'water' | 'space'

export type ResourceLevel = 'low' | 'medium' | 'high'

export type ResourceLevels = Record<ResourceKey, ResourceLevel>

export type PopulationPrediction = 'increase' | 'decrease' | 'remain-stable'

export type InterventionId =
  | 'food-shortage'
  | 'food-restoration'
  | 'mild-drought'

export interface CapacityResult {
  carryingCapacity: number
  limitingFactors: ResourceKey[]
}

export interface EcosystemState extends CapacityResult {
  round: number
  resources: ResourceLevels
  deerPopulation: number
}

export interface RoundResult extends CapacityResult {
  round: number
  resources: ResourceLevels
  deerBefore: number
  deerChange: number
  deerAfter: number
  intervention: InterventionId | null
}

export interface RoundTransition {
  nextState: EcosystemState
  result: RoundResult
}
