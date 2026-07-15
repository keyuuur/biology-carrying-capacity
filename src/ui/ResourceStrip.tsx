import { getResourceCapacity } from '../simulation/carryingCapacityModel'
import type { ResourceKey, ResourceLevels } from '../simulation/types'

interface ResourceStripProps {
  resources: ResourceLevels
  limitingFactors: readonly ResourceKey[]
  revealCapacity: boolean
}

const RESOURCE_META: Readonly<Record<ResourceKey, { label: string; symbol: string }>> = {
  food: { label: 'Food', symbol: 'F' },
  water: { label: 'Water', symbol: 'W' },
  space: { label: 'Habitat space', symbol: 'S' },
}

const RESOURCE_ORDER: readonly ResourceKey[] = ['food', 'water', 'space']

export function ResourceStrip({
  resources,
  limitingFactors,
  revealCapacity,
}: ResourceStripProps) {
  return (
    <section className="resource-strip" aria-label="Habitat resource levels">
      {RESOURCE_ORDER.map((resource) => {
        const meta = RESOURCE_META[resource]
        const level = resources[resource]
        const isLimiting = revealCapacity && limitingFactors.includes(resource)

        return (
          <article
            key={resource}
            className={`resource-card resource-card--${resource}${isLimiting ? ' is-limiting' : ''}`}
          >
            <span className="resource-symbol" aria-hidden="true">{meta.symbol}</span>
            <div>
              <span>{meta.label}</span>
              <strong>{capitalize(level)}</strong>
              <small>
                {revealCapacity
                  ? `supports about ${getResourceCapacity(level)} deer`
                  : 'capacity hidden until round 1'}
              </small>
            </div>
            {isLimiting && <span className="limiting-badge">Limiting</span>}
          </article>
        )
      })}
    </section>
  )
}

function capitalize(value: string): string {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`
}
