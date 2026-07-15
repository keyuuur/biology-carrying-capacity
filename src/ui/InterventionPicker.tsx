import { INTERVENTION_LIST } from '../simulation/interventions'
import type { InterventionId, PopulationPrediction } from '../simulation/types'

interface InterventionPickerProps {
  selectedIntervention: InterventionId | null
  prediction: PopulationPrediction | null
  onSelectIntervention: (intervention: InterventionId) => void
  onPredictionChange: (prediction: PopulationPrediction) => void
}

const OUTCOME_OPTIONS: readonly {
  value: PopulationPrediction
  label: string
}[] = [
  { value: 'increase', label: 'Population increases' },
  { value: 'decrease', label: 'Population decreases' },
  { value: 'remain-stable', label: 'Population stays near 30' },
]

const CARD_DETAILS: Readonly<
  Record<InterventionId, { tag: string; explanation: string }>
> = {
  'food-shortage': {
    tag: 'Resource decreases',
    explanation: 'A disease reduces the plants deer can eat.',
  },
  'food-restoration': {
    tag: 'Resource increases',
    explanation: 'Native plants recover and provide more food.',
  },
  'mild-drought': {
    tag: 'Possible new limit',
    explanation: 'The water supply drops from high to medium.',
  },
}

export function InterventionPicker({
  selectedIntervention,
  prediction,
  onSelectIntervention,
  onPredictionChange,
}: InterventionPickerProps) {
  return (
    <section className="intervention-panel" aria-labelledby="event-title">
      <div className="event-step">Decision point • before round 3</div>
      <p className="eyebrow">Change one variable</p>
      <h2 id="event-title">Choose the habitat event to investigate</h2>
      <p>
        Every other condition stays the same. That makes the graph useful
        evidence about cause and effect.
      </p>

      <div className="intervention-grid">
        {INTERVENTION_LIST.map((intervention) => {
          const details = CARD_DETAILS[intervention.id]
          const isSelected = selectedIntervention === intervention.id

          return (
            <button
              key={intervention.id}
              type="button"
              className="intervention-card"
              aria-pressed={isSelected}
              onClick={() => onSelectIntervention(intervention.id)}
            >
              <span className="event-tag">{details.tag}</span>
              <strong>{intervention.title}</strong>
              <span>{details.explanation}</span>
              <small>{intervention.description}</small>
            </button>
          )
        })}
      </div>

      {selectedIntervention && (
        <fieldset className="event-prediction">
          <legend>What do you predict after this change?</legend>
          <div className="compact-options">
            {OUTCOME_OPTIONS.map((option) => (
              <label key={option.value}>
                <input
                  type="radio"
                  name="intervention-prediction"
                  value={option.value}
                  checked={prediction === option.value}
                  onChange={() => onPredictionChange(option.value)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </section>
  )
}
