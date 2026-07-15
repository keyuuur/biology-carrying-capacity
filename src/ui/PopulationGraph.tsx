import { useId } from 'react'
import type { GraphEvidencePoint } from '../learning/resultSchema'

export interface PopulationGraphPoint {
  round: number
  deerPopulation: number
  carryingCapacity: number
}

interface PopulationGraphProps {
  points: readonly PopulationGraphPoint[]
  showCapacity: boolean
  showIntervention?: boolean
  evidenceMode?: boolean
  selectedPreRound?: number | null
  selectedPostRound?: number | null
  onSelectEvidence?: (point: GraphEvidencePoint) => void
  title?: string
}

const VIEW_WIDTH = 640
const VIEW_HEIGHT = 330
const PLOT = { left: 62, right: 22, top: 24, bottom: 52 }
const MAX_ROUND = 5
const MAX_POPULATION = 50
const Y_TICKS = [0, 10, 20, 30, 40, 50]

export function PopulationGraph({
  points,
  showCapacity,
  showIntervention = false,
  evidenceMode = false,
  selectedPreRound = null,
  selectedPostRound = null,
  onSelectEvidence,
  title = 'Deer population across simulation rounds',
}: PopulationGraphProps) {
  const titleId = useId()
  const descriptionId = useId()
  const populationPath = linePath(points, 'deerPopulation')
  const capacityPath = stepPath(points)

  return (
    <figure className="population-graph" aria-labelledby={titleId}>
      <div className="graph-heading">
        <div>
          <p className="eyebrow">Live evidence</p>
          <h2 id={titleId}>{title}</h2>
        </div>
        <div className="graph-legend" aria-label="Graph legend">
          <span><i className="legend-line legend-line--population" />Deer</span>
          {showCapacity && (
            <span><i className="legend-line legend-line--capacity" />Capacity</span>
          )}
        </div>
      </div>

      <svg
        className="graph-svg"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="img"
        aria-labelledby={`${titleId} ${descriptionId}`}
      >
        <desc id={descriptionId}>
          A line graph with simulation rounds zero through five on the horizontal
          axis and deer population zero through fifty on the vertical axis.
        </desc>

        {Y_TICKS.map((tick) => (
          <g key={tick}>
            <line
              className="graph-grid-line"
              x1={PLOT.left}
              x2={VIEW_WIDTH - PLOT.right}
              y1={yPosition(tick)}
              y2={yPosition(tick)}
            />
            <text className="graph-axis-label" x={PLOT.left - 12} y={yPosition(tick) + 5} textAnchor="end">
              {tick}
            </text>
          </g>
        ))}

        {Array.from({ length: MAX_ROUND + 1 }, (_, round) => (
          <g key={round}>
            <line
              className="graph-tick"
              x1={xPosition(round)}
              x2={xPosition(round)}
              y1={VIEW_HEIGHT - PLOT.bottom}
              y2={VIEW_HEIGHT - PLOT.bottom + 7}
            />
            <text
              className="graph-axis-label"
              x={xPosition(round)}
              y={VIEW_HEIGHT - PLOT.bottom + 28}
              textAnchor="middle"
            >
              {round}
            </text>
          </g>
        ))}

        <text className="graph-axis-title" x={VIEW_WIDTH / 2} y={VIEW_HEIGHT - 8} textAnchor="middle">
          Simulation round
        </text>
        <text
          className="graph-axis-title"
          x={18}
          y={VIEW_HEIGHT / 2}
          textAnchor="middle"
          transform={`rotate(-90 18 ${VIEW_HEIGHT / 2})`}
        >
          Deer population
        </text>

        {showIntervention && (
          <g>
            <line
              className="graph-intervention-line"
              x1={xPosition(3)}
              x2={xPosition(3)}
              y1={PLOT.top}
              y2={VIEW_HEIGHT - PLOT.bottom}
            />
            <text className="graph-intervention-label" x={xPosition(3) + 8} y={PLOT.top + 16}>
              Resource change
            </text>
          </g>
        )}

        {showCapacity && capacityPath && (
          <path className="graph-capacity-path" d={capacityPath} />
        )}
        {populationPath && <path className="graph-population-path" d={populationPath} />}

        {points.map((point) => (
          <g key={point.round}>
            <circle
              className="graph-point"
              cx={xPosition(point.round)}
              cy={yPosition(point.deerPopulation)}
              r={7}
            />
            <text
              className="graph-point-label"
              x={xPosition(point.round)}
              y={yPosition(point.deerPopulation) - 13}
              textAnchor="middle"
            >
              {point.deerPopulation}
            </text>
          </g>
        ))}
      </svg>

      {evidenceMode && onSelectEvidence && (
        <div className="evidence-picker" aria-label="Choose two graph points as evidence">
          <p>Select one point from before the change and one from after it.</p>
          <div className="evidence-groups">
            <EvidenceGroup
              label="Before change"
              points={points.filter((point) => point.round <= 2)}
              selectedRound={selectedPreRound}
              onSelect={onSelectEvidence}
            />
            <EvidenceGroup
              label="After change"
              points={points.filter((point) => point.round >= 3)}
              selectedRound={selectedPostRound}
              onSelect={onSelectEvidence}
            />
          </div>
        </div>
      )}

      <details className="graph-data">
        <summary>View exact graph values</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Round</th>
                <th scope="col">Deer</th>
                {showCapacity && <th scope="col">Capacity</th>}
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.round}>
                  <th scope="row">{point.round}</th>
                  <td>{point.deerPopulation}</td>
                  {showCapacity && <td>{point.carryingCapacity}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}

interface EvidenceGroupProps {
  label: string
  points: readonly PopulationGraphPoint[]
  selectedRound: number | null
  onSelect: (point: GraphEvidencePoint) => void
}

function EvidenceGroup({ label, points, selectedRound, onSelect }: EvidenceGroupProps) {
  const phase = label === 'Before change' ? 'pre-intervention' : 'post-intervention'

  return (
    <fieldset className="evidence-group">
      <legend>{label}</legend>
      <div className="evidence-buttons">
        {points.map((point) => (
          <button
            key={point.round}
            type="button"
            className="evidence-button"
            aria-pressed={selectedRound === point.round}
            onClick={() =>
              onSelect({
                phase,
                round: point.round,
                deerPopulation: point.deerPopulation,
              })
            }
          >
            Round {point.round}
            <strong>{point.deerPopulation} deer</strong>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function linePath(
  points: readonly PopulationGraphPoint[],
  key: 'deerPopulation',
): string {
  return points
    .map((point, index) => {
      const command = index === 0 ? 'M' : 'L'
      return `${command} ${xPosition(point.round)} ${yPosition(point[key])}`
    })
    .join(' ')
}

function stepPath(points: readonly PopulationGraphPoint[]): string {
  if (points.length === 0) {
    return ''
  }

  const [first, ...rest] = points
  let path = `M ${xPosition(first.round)} ${yPosition(first.carryingCapacity)}`

  for (const point of rest) {
    path += ` H ${xPosition(point.round)} V ${yPosition(point.carryingCapacity)}`
  }

  return path
}

function xPosition(round: number): number {
  const plotWidth = VIEW_WIDTH - PLOT.left - PLOT.right
  return PLOT.left + (round / MAX_ROUND) * plotWidth
}

function yPosition(value: number): number {
  const plotHeight = VIEW_HEIGHT - PLOT.top - PLOT.bottom
  return PLOT.top + ((MAX_POPULATION - value) / MAX_POPULATION) * plotHeight
}
