import type {
  InterventionId,
  ResourceKey,
  ResourceLevel,
  ResourceLevels,
} from './types'

export interface Intervention {
  id: InterventionId
  title: string
  description: string
  resource: ResourceKey
  from: ResourceLevel
  to: ResourceLevel
}

export const INTERVENTIONS: Readonly<Record<InterventionId, Intervention>> = {
  'food-shortage': {
    id: 'food-shortage',
    title: 'Food shortage',
    description: 'Food drops from medium to low.',
    resource: 'food',
    from: 'medium',
    to: 'low',
  },
  'food-restoration': {
    id: 'food-restoration',
    title: 'Food restoration',
    description: 'Food rises from medium to high.',
    resource: 'food',
    from: 'medium',
    to: 'high',
  },
  'mild-drought': {
    id: 'mild-drought',
    title: 'Mild drought',
    description: 'Water drops from high to medium.',
    resource: 'water',
    from: 'high',
    to: 'medium',
  },
}

export const INTERVENTION_LIST: readonly Intervention[] = Object.values(INTERVENTIONS)

export function getIntervention(interventionId: InterventionId): Intervention {
  return INTERVENTIONS[interventionId]
}

export function applyIntervention(
  resources: ResourceLevels,
  interventionId: InterventionId,
): ResourceLevels {
  const intervention = getIntervention(interventionId)

  return {
    ...resources,
    [intervention.resource]: intervention.to,
  }
}
