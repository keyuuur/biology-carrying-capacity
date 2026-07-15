import { useState } from 'react'
import { buildGraphPoints } from '../app/graphData'
import type { HabitatAssetStatus } from '../game/habitatScene'
import {
  calculateCarryingCapacity,
  createEcosystemState,
  runRound,
} from '../simulation/carryingCapacityModel'
import type { ResourceKey, ResourceLevel, RoundResult } from '../simulation/types'
import { HabitatViewport } from './HabitatViewport'
import { PopulationGraph } from './PopulationGraph'
import { ResourceStrip } from './ResourceStrip'

interface SandboxPanelProps {
  onReturn: () => void
}

const RESOURCE_LABELS: Readonly<Record<ResourceKey, string>> = {
  food: 'Food',
  water: 'Water',
  space: 'Habitat space',
}
const RESOURCE_ORDER: readonly ResourceKey[] = ['food', 'water', 'space']
const LEVELS: readonly ResourceLevel[] = ['low', 'medium', 'high']

export function SandboxPanel({ onReturn }: SandboxPanelProps) {
  const [startingState, setStartingState] = useState(createEcosystemState)
  const [ecosystem, setEcosystem] = useState(startingState)
  const [rounds, setRounds] = useState<RoundResult[]>([])
  const [assetStatus, setAssetStatus] = useState<HabitatAssetStatus>('loading')
  const lastRound = rounds.at(-1)
  const activity = lastRound
    ? lastRound.deerChange > 0
      ? 'eat'
      : lastRound.deerChange < 0
        ? 'walk'
        : 'idle'
    : 'idle'

  const setResource = (resource: ResourceKey, level: ResourceLevel) => {
    if (ecosystem.round >= 5) return
    const resources = { ...ecosystem.resources, [resource]: level }
    setEcosystem({
      ...ecosystem,
      resources,
      ...calculateCarryingCapacity(resources),
    })
    if (ecosystem.round === 0) {
      setStartingState(createEcosystemState(resources, ecosystem.deerPopulation))
    }
  }

  const runSandboxRound = () => {
    if (ecosystem.round >= 5) return
    const transition = runRound(ecosystem)
    setEcosystem(transition.nextState)
    setRounds((current) => [...current, transition.result])
  }

  const resetSandbox = () => {
    const reset = createEcosystemState()
    setStartingState(reset)
    setEcosystem(reset)
    setRounds([])
  }

  return (
    <main className="sandbox-shell">
      <header className="sandbox-header">
        <div>
          <p className="eyebrow">Optional ungraded replay</p>
          <h1>Free exploration sandbox</h1>
          <p>Change any resource between rounds and watch the capacity line move.</p>
        </div>
        <button type="button" className="secondary-button" onClick={onReturn}>
          ← Return to report
        </button>
      </header>

      <div className="sandbox-grid">
        <section className="sandbox-controls" aria-label="Sandbox resource controls">
          <ResourceStrip
            resources={ecosystem.resources}
            limitingFactors={ecosystem.limitingFactors}
            revealCapacity
          />
          <div className="sandbox-control-grid">
            {RESOURCE_ORDER.map((resource) => (
              <fieldset key={resource}>
                <legend>{RESOURCE_LABELS[resource]}</legend>
                <div>
                  {LEVELS.map((level) => (
                    <button
                      key={level}
                      type="button"
                      disabled={ecosystem.round >= 5}
                      aria-pressed={ecosystem.resources[resource] === level}
                      onClick={() => setResource(resource, level)}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="sandbox-habitat">
            <HabitatViewport
              population={ecosystem.deerPopulation}
              foodLevel={ecosystem.resources.food}
              waterLevel={ecosystem.resources.water}
              spaceLevel={ecosystem.resources.space}
              activity={activity}
              onAssetStatus={setAssetStatus}
            />
            <div className="sandbox-readout">
              <span>{ecosystem.deerPopulation} deer</span>
              <span>Capacity: about {ecosystem.carryingCapacity}</span>
              <span>
                {assetStatus === 'ready'
                  ? 'Animated deer ready'
                  : assetStatus === 'fallback'
                    ? 'Simple habitat mode'
                    : 'Loading animated deer'}
              </span>
            </div>
          </div>

          <div className="sandbox-actions">
            <button type="button" className="secondary-button" onClick={resetSandbox}>
              Reset sandbox
            </button>
            <button
              type="button"
              className="primary-button"
              disabled={ecosystem.round >= 5}
              onClick={runSandboxRound}
            >
              {ecosystem.round >= 5 ? 'Five rounds complete' : `Run sandbox round ${ecosystem.round + 1}`}
            </button>
          </div>
        </section>

        <PopulationGraph
          title="Sandbox population graph"
          points={buildGraphPoints(startingState, rounds)}
          showCapacity
        />
      </div>
    </main>
  )
}
