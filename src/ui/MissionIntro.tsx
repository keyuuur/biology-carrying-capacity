import type { PopulationPrediction } from '../simulation/types'
import { ResourceStrip } from './ResourceStrip'
import { createEcosystemState } from '../simulation/carryingCapacityModel'

interface MissionIntroProps {
  prediction: PopulationPrediction | null
  onPredictionChange: (prediction: PopulationPrediction) => void
  onStart: () => void
}

const INITIAL_STATE = createEcosystemState()

const PREDICTIONS: readonly {
  value: PopulationPrediction
  label: string
  detail: string
}[] = [
  { value: 'increase', label: 'Increase', detail: 'The herd will grow.' },
  { value: 'decrease', label: 'Decrease', detail: 'The herd will shrink.' },
  {
    value: 'remain-stable',
    label: 'Stay near 30',
    detail: 'The herd will remain about the same size.',
  },
]

export function MissionIntro({
  prediction,
  onPredictionChange,
  onStart,
}: MissionIntroProps) {
  return (
    <main className="mission-intro">
      <section className="intro-copy">
        <div className="mission-kicker">
          <span>Mission 01</span>
          <span>10–15 minutes</span>
        </div>
        <p className="eyebrow">Ecosystem management simulator</p>
        <h1>Habitat Balance Lab</h1>
        <p className="intro-lede">
          Find out how many deer this habitat can support. Use the graph—not
          guesswork—to explain what happens when one resource changes.
        </p>

        <div className="learning-target">
          <strong>Your job</strong>
          <span>Predict → test one change → use evidence → write a CER.</span>
        </div>
      </section>

      <section className="intro-panel" aria-labelledby="starting-habitat-title">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Starting conditions</p>
            <h2 id="starting-habitat-title">A stable herd of 30 deer</h2>
          </div>
          <span className="population-pill">30 deer</span>
        </div>

        <ResourceStrip
          resources={INITIAL_STATE.resources}
          limitingFactors={INITIAL_STATE.limitingFactors}
          revealCapacity={false}
        />

        <fieldset className="prediction-fieldset">
          <legend>Before you test: what will the population do?</legend>
          <p>Look at the habitat conditions and make your best prediction.</p>
          <div className="prediction-options">
            {PREDICTIONS.map((option) => (
              <label key={option.value} className="prediction-option">
                <input
                  type="radio"
                  name="baseline-prediction"
                  value={option.value}
                  checked={prediction === option.value}
                  onChange={() => onPredictionChange(option.value)}
                />
                <span>
                  <strong>{option.label}</strong>
                  <small>{option.detail}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <button
          type="button"
          className="primary-button primary-button--wide"
          disabled={!prediction}
          onClick={onStart}
        >
          Enter the habitat
          <span aria-hidden="true">→</span>
        </button>
        <p className="micro-note">
          A simulation round is an abstract step—not automatically one year.
        </p>
      </section>
    </main>
  )
}
