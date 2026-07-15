import type { HabitatAssetStatus } from '../game/habitatScene'
import { buildGraphPoints } from '../app/graphData'
import { canRunRound, type MissionState } from '../app/missionState'
import { getRoundFeedback } from '../learning/feedback'
import type { InterventionId, PopulationPrediction } from '../simulation/types'
import { HabitatViewport } from './HabitatViewport'
import { InterventionPicker } from './InterventionPicker'
import { PopulationGraph } from './PopulationGraph'
import { ResourceStrip } from './ResourceStrip'

interface SimulationPanelProps {
  state: MissionState
  assetStatus: HabitatAssetStatus
  roundLocked: boolean
  onAssetStatus: (status: HabitatAssetStatus) => void
  onSelectIntervention: (intervention: InterventionId) => void
  onInterventionPrediction: (prediction: PopulationPrediction) => void
  onRunRound: () => void
}

export function SimulationPanel({
  state,
  assetStatus,
  roundLocked,
  onAssetStatus,
  onSelectIntervention,
  onInterventionPrediction,
  onRunRound,
}: SimulationPanelProps) {
  const { ecosystem, session } = state
  const points = buildGraphPoints(session.startingState, session.rounds)
  const lastRound = session.rounds.at(-1)
  const feedback = lastRound ? getRoundFeedback(lastRound) : null
  const showCapacity = ecosystem.round >= 1
  const needsIntervention = ecosystem.round === 2
  const activity = lastRound
    ? lastRound.deerChange > 0
      ? 'eat'
      : lastRound.deerChange < 0
        ? 'walk'
        : 'idle'
    : 'idle'

  return (
    <main className="game-shell">
      <header className="mission-header">
        <div>
          <p className="eyebrow">Habitat Balance Lab</p>
          <h1>How many deer can this habitat support?</h1>
        </div>
        <div className="round-counter" aria-label={`Round ${ecosystem.round} of 5`}>
          <span>Simulation progress</span>
          <strong>{ecosystem.round} / 5 rounds</strong>
          <div className="round-dots" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => (
              <i key={index} className={index < ecosystem.round ? 'is-complete' : ''} />
            ))}
          </div>
        </div>
      </header>

      <section className="simulation-grid">
        <div className="habitat-column">
          <div className="habitat-stage">
            <HabitatViewport
              population={ecosystem.deerPopulation}
              foodLevel={ecosystem.resources.food}
              waterLevel={ecosystem.resources.water}
              spaceLevel={ecosystem.resources.space}
              activity={activity}
              onAssetStatus={onAssetStatus}
            />
            <div className="habitat-hud">
              <div>
                <span>Current herd</span>
                <strong>{ecosystem.deerPopulation} deer</strong>
              </div>
              <div>
                <span>Carrying capacity</span>
                <strong>{showCapacity ? `about ${ecosystem.carryingCapacity}` : 'Predict first'}</strong>
              </div>
              <span className={`asset-status asset-status--${assetStatus}`}>
                {assetStatus === 'ready'
                  ? 'Animated habitat ready'
                  : assetStatus === 'fallback'
                    ? 'Simple habitat mode'
                    : 'Loading habitat'}
              </span>
            </div>
          </div>

          <ResourceStrip
            resources={ecosystem.resources}
            limitingFactors={ecosystem.limitingFactors}
            revealCapacity={showCapacity}
          />

          {feedback && (
            <aside className={`round-feedback round-feedback--${feedback.tone}`} aria-live="polite">
              <span>Round {lastRound?.round} result</span>
              <strong>{feedback.heading}</strong>
              <p>{feedback.detail}</p>
            </aside>
          )}

          {needsIntervention && (
            <InterventionPicker
              selectedIntervention={session.intervention}
              prediction={session.predictions.afterIntervention}
              onSelectIntervention={onSelectIntervention}
              onPredictionChange={onInterventionPrediction}
            />
          )}

          <div className="run-controls">
            <div>
              <strong>{nextRoundHeading(ecosystem.round)}</strong>
              <span>{nextRoundHelper(ecosystem.round)}</span>
            </div>
            <button
              type="button"
              className="primary-button run-button"
              disabled={!canRunRound(state) || roundLocked}
              onClick={onRunRound}
            >
              {roundLocked ? 'Updating habitat…' : runButtonLabel(ecosystem.round)}
              <span aria-hidden="true">▶</span>
            </button>
          </div>
        </div>

        <div className="graph-column">
          <PopulationGraph
            points={points}
            showCapacity={showCapacity}
            showIntervention={ecosystem.round >= 3}
          />
          <aside className="science-note">
            <strong>What the model means</strong>
            <p>
              The population moves halfway toward carrying capacity each round.
              Real populations fluctuate; this predictable model helps isolate
              the effect of one resource.
            </p>
          </aside>
        </div>
      </section>
    </main>
  )
}

function nextRoundHeading(round: number): string {
  if (round < 2) return 'Keep the baseline conditions steady.'
  if (round === 2) return 'Choose one event before you continue.'
  return 'Keep the changed condition steady.'
}

function nextRoundHelper(round: number): string {
  if (round === 0) return 'Round 1 reveals the estimated carrying capacity.'
  if (round === 1) return 'A second baseline point makes the comparison clearer.'
  if (round === 2) return 'Select an event and predict its effect to unlock round 3.'
  return 'No other resources change, so your graph remains a controlled test.'
}

function runButtonLabel(round: number): string {
  if (round === 0) return 'Run baseline round 1'
  if (round === 1) return 'Run baseline round 2'
  if (round === 2) return 'Apply event & run round 3'
  return `Run round ${round + 1}`
}
