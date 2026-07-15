import type { ResourceKey, RoundResult } from '../simulation/types'

export interface RoundFeedback {
  heading: string
  detail: string
  tone: 'increase' | 'decrease' | 'stable'
}

const RESOURCE_LABELS: Readonly<Record<ResourceKey, string>> = {
  food: 'food',
  water: 'water',
  space: 'habitat space',
}

export function getRoundFeedback(result: RoundResult): RoundFeedback {
  const factorText = formatFactors(result.limitingFactors)

  if (result.deerChange > 0) {
    return {
      heading: `The herd grew by ${result.deerChange} deer.`,
      detail: `${factorText} supports about ${result.carryingCapacity} deer, so the population is moving upward toward that capacity.`,
      tone: 'increase',
    }
  }

  if (result.deerChange < 0) {
    return {
      heading: `The herd decreased by ${Math.abs(result.deerChange)} deer.`,
      detail: `${factorText} supports about ${result.carryingCapacity} deer, so the population is moving downward toward that capacity.`,
      tone: 'decrease',
    }
  }

  if (result.intervention === 'mild-drought') {
    return {
      heading: `The herd stayed at ${result.deerAfter} deer.`,
      detail: `Water fell, but food already limited the habitat to 30 deer. Food and water are now co-limiting, so capacity did not change.`,
      tone: 'stable',
    }
  }

  return {
    heading: `The herd stayed at ${result.deerAfter} deer.`,
    detail: `${factorText} and the population are both near ${result.carryingCapacity}, so the graph remains level.`,
    tone: 'stable',
  }
}

export function formatFactors(factors: readonly ResourceKey[]): string {
  const labels = factors.map((factor) => RESOURCE_LABELS[factor])

  if (labels.length === 1) {
    return capitalize(labels[0])
  }

  if (labels.length === 2) {
    return `${capitalize(labels[0])} and ${labels[1]}`
  }

  return `${capitalize(labels.slice(0, -1).join(', '))}, and ${labels.at(-1)}`
}

function capitalize(value: string): string {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`
}
