import { buildGraphPoints } from '../app/graphData'
import { canCompleteMission, type MissionState } from '../app/missionState'
import type { GraphEvidencePoint } from '../learning/resultSchema'
import { getIntervention } from '../simulation/interventions'
import { PopulationGraph } from './PopulationGraph'

interface CerPanelProps {
  state: MissionState
  onSelectEvidence: (point: GraphEvidencePoint) => void
  onInterpretationChange: (value: string) => void
  onClaimChange: (value: string) => void
  onReasoningChange: (value: string) => void
  onComplete: () => void
}

export function CerPanel({
  state,
  onSelectEvidence,
  onInterpretationChange,
  onClaimChange,
  onReasoningChange,
  onComplete,
}: CerPanelProps) {
  const { session } = state
  const points = buildGraphPoints(session.startingState, session.rounds)
  const pre = session.selectedGraphEvidence.preIntervention
  const post = session.selectedGraphEvidence.postIntervention
  const intervention = session.intervention
    ? getIntervention(session.intervention)
    : null
  const complete = canCompleteMission(state)

  return (
    <main className="cer-shell">
      <header className="cer-header">
        <div>
          <p className="eyebrow">Final investigation step</p>
          <h1>Build your evidence-based explanation</h1>
          <p>
            Your event was <strong>{intervention?.title ?? 'the resource change'}</strong>.
            Use exact graph values—not the animal animation—as scientific evidence.
          </p>
        </div>
        <span className="no-score-badge">Mission report • no score</span>
      </header>

      <section className="cer-layout">
        <PopulationGraph
          title="Choose evidence from your population graph"
          points={points}
          showCapacity
          showIntervention
          evidenceMode
          selectedPreRound={pre?.round}
          selectedPostRound={post?.round}
          onSelectEvidence={onSelectEvidence}
        />

        <form
          className="cer-form"
          onSubmit={(event) => {
            event.preventDefault()
            onComplete()
          }}
        >
          <div className="cer-section">
            <label htmlFor="graph-interpretation">
              <span>Graph interpretation</span>
              <small>Describe the pattern before and after the resource change.</small>
            </label>
            <textarea
              id="graph-interpretation"
              value={session.graphInterpretation}
              onChange={(event) => onInterpretationChange(event.target.value)}
              placeholder="The deer population stayed near 30 at first. After..."
              rows={4}
            />
          </div>

          <div className="cer-divider"><span>CER</span></div>

          <div className="cer-section">
            <label htmlFor="cer-claim">
              <span>Claim</span>
              <small>State what this habitat can support after the change.</small>
            </label>
            <textarea
              id="cer-claim"
              value={session.cer.claim}
              onChange={(event) => onClaimChange(event.target.value)}
              placeholder="After the event, this habitat can support about..."
              rows={3}
            />
          </div>

          <div className="cer-section cer-evidence-summary">
            <span className="field-label">Evidence</span>
            <small>Your two selected graph points will be saved as evidence.</small>
            <div className="selected-evidence">
              <EvidenceChip label="Before" point={pre} />
              <EvidenceChip label="After" point={post} />
            </div>
          </div>

          <div className="cer-section">
            <label htmlFor="cer-reasoning">
              <span>Reasoning</span>
              <small>Connect the limiting resource, capacity, and population change.</small>
            </label>
            <textarea
              id="cer-reasoning"
              value={session.cer.reasoning}
              onChange={(event) => onReasoningChange(event.target.value)}
              placeholder="Because carrying capacity is the largest population an environment can support..."
              rows={5}
            />
          </div>

          <details className="sentence-starters">
            <summary>Need sentence starters?</summary>
            <ul>
              <li><strong>Claim:</strong> The changed habitat can support about ___ deer.</li>
              <li><strong>Evidence:</strong> The graph shows ___ deer at round ___ and ___ at round ___.</li>
              <li><strong>Reasoning:</strong> When ___ became limiting, carrying capacity ___, so net births, deaths, and movement caused the population to ___.</li>
            </ul>
          </details>

          <div className="completion-checklist" aria-label="Mission report requirements">
            <Requirement met={Boolean(pre && post)} label="Two graph points selected" />
            <Requirement met={session.graphInterpretation.trim().length >= 10} label="Graph pattern explained" />
            <Requirement met={session.cer.claim.trim().length >= 10} label="Claim completed" />
            <Requirement met={session.cer.reasoning.trim().length >= 10} label="Reasoning completed" />
          </div>

          <button
            type="submit"
            className="primary-button primary-button--wide"
            disabled={!complete}
          >
            Finish mission report
            <span aria-hidden="true">→</span>
          </button>
          <p className="micro-note">
            The app checks completion only. It does not automatically grade your scientific ideas.
          </p>
        </form>
      </section>
    </main>
  )
}

interface EvidenceChipProps {
  label: string
  point: GraphEvidencePoint | null
}

function EvidenceChip({ label, point }: EvidenceChipProps) {
  return (
    <div className={point ? 'evidence-chip is-filled' : 'evidence-chip'}>
      <span>{label}</span>
      <strong>{point ? `Round ${point.round}: ${point.deerPopulation} deer` : 'Choose a point'}</strong>
    </div>
  )
}

function Requirement({ met, label }: { met: boolean; label: string }) {
  return (
    <span className={met ? 'requirement is-met' : 'requirement'}>
      <i aria-hidden="true">{met ? '✓' : '○'}</i>
      {label}
    </span>
  )
}
