import { buildGraphPoints } from '../app/graphData'
import { formatFactors } from '../learning/feedback'
import {
  createFutureSheetsPreview,
  type ResultSaveReceipt,
  type SessionResult,
} from '../learning/resultSchema'
import { getIntervention } from '../simulation/interventions'
import { PopulationGraph } from './PopulationGraph'

interface ResultsPanelProps {
  session: SessionResult
  receipt: ResultSaveReceipt | null
  onOpenSandbox: () => void
  onRestart: () => void
}

export function ResultsPanel({
  session,
  receipt,
  onOpenSandbox,
  onRestart,
}: ResultsPanelProps) {
  const points = buildGraphPoints(session.startingState, session.rounds)
  const lastRound = session.rounds.at(-1)
  const intervention = session.intervention
    ? getIntervention(session.intervention)
    : null
  const teacherPreview = {
    session,
    futureSheets: createFutureSheetsPreview(session),
  }

  return (
    <main className="results-shell">
      <header className="results-hero">
        <div className="completion-mark" aria-hidden="true">✓</div>
        <p className="eyebrow">Investigation complete</p>
        <h1>Your habitat mission report</h1>
        <p>
          You tested one variable, collected graph evidence, and explained how
          a limiting factor affected carrying capacity.
        </p>
        <div className="result-stat-row">
          <div><span>Event tested</span><strong>{intervention?.title ?? 'Resource change'}</strong></div>
          <div><span>Final population</span><strong>{lastRound?.deerAfter ?? 30} deer</strong></div>
          <div><span>Final capacity</span><strong>about {lastRound?.carryingCapacity ?? 30}</strong></div>
          <div><span>Limiting resource</span><strong>{lastRound ? formatFactors(lastRound.limitingFactors) : 'Food'}</strong></div>
        </div>
      </header>

      <section className="results-grid">
        <PopulationGraph
          title="Your completed population graph"
          points={points}
          showCapacity
          showIntervention
        />

        <article className="report-card">
          <p className="eyebrow">Your explanation</p>
          <ReportSection label="Graph interpretation" value={session.graphInterpretation} />
          <ReportSection label="Claim" value={session.cer.claim} />
          <ReportSection label="Evidence" value={session.cer.evidence.join(' • ')} />
          <ReportSection label="Reasoning" value={session.cer.reasoning} />
        </article>
      </section>

      <aside className="science-guardrail">
        <strong>Remember what this model shows</strong>
        <p>
          Carrying capacity changes with environmental conditions; it is not a
          fixed trait of deer. Real populations fluctuate, so the final point
          does not have to equal capacity exactly.
        </p>
      </aside>

      <details className="teacher-preview">
        <summary>Teacher/debug result preview</summary>
        <div className="privacy-note">
          <strong>{receipt?.message ?? 'Preparing anonymous preview…'}</strong>
          <span>No student name, score, or period is included.</span>
        </div>
        <pre>{JSON.stringify(teacherPreview, null, 2)}</pre>
      </details>

      <div className="results-actions">
        <button type="button" className="secondary-button" onClick={onRestart}>
          Restart guided mission
        </button>
        <button type="button" className="primary-button" onClick={onOpenSandbox}>
          Explore the sandbox
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </main>
  )
}

function ReportSection({ label, value }: { label: string; value: string }) {
  return (
    <section className="report-section">
      <h2>{label}</h2>
      <p>{value}</p>
    </section>
  )
}
