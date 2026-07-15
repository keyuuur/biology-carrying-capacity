import { HABITAT_EVENTS } from "../simulation/catalogs";
import type { PopulationGraphPoint } from "../app/graphData";

const WIDTH = 720;
const HEIGHT = 390;
const MARGIN = { top: 28, right: 28, bottom: 58, left: 62 };
const PLOT_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;
const MAX_Y = 60;

export function PopulationGraph({
  points,
  title = "Deer population and carrying capacity",
}: {
  points: readonly PopulationGraphPoint[];
  title?: string;
}) {
  const x = (round: number) => MARGIN.left + (round / 8) * PLOT_WIDTH;
  const y = (value: number) =>
    MARGIN.top + PLOT_HEIGHT - (value / MAX_Y) * PLOT_HEIGHT;
  const populationPath = points
    .map(
      (point, index) =>
        `${index ? "L" : "M"} ${x(point.round)} ${y(point.deerPopulation)}`,
    )
    .join(" ");
  const capacityPath = points
    .map(
      (point, index) =>
        `${index ? "L" : "M"} ${x(point.round)} ${y(point.carryingCapacity)}`,
    )
    .join(" ");
  const description = points
    .map(
      (point) =>
        `Round ${point.round}: ${point.deerPopulation} deer, carrying capacity ${point.carryingCapacity}${point.eventId ? `, ${HABITAT_EVENTS[point.eventId].title}` : ""}`,
    )
    .join(". ");

  return (
    <figure className="population-graph panel">
      <div className="graph-heading">
        <div>
          <p className="eyebrow">Live evidence</p>
          <h2>{title}</h2>
        </div>
        <div className="graph-legend" aria-label="Graph legend">
          <span>
            <i className="legend-line" /> Deer population N
          </span>
          <span>
            <i className="legend-line legend-line--capacity" /> Carrying
            capacity K
          </span>
        </div>
      </div>
      <svg
        className="graph-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${title}. ${description}`}
      >
        {[0, 10, 20, 30, 40, 50, 60].map((tick) => (
          <g key={tick}>
            <line
              className="graph-grid-line"
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text
              className="graph-axis-label"
              x={MARGIN.left - 12}
              y={y(tick) + 5}
              textAnchor="end"
            >
              {tick}
            </text>
          </g>
        ))}
        {Array.from({ length: 9 }, (_, round) => (
          <g key={round}>
            <line
              className="graph-tick"
              x1={x(round)}
              x2={x(round)}
              y1={HEIGHT - MARGIN.bottom}
              y2={HEIGHT - MARGIN.bottom + 6}
            />
            <text
              className="graph-axis-label"
              x={x(round)}
              y={HEIGHT - MARGIN.bottom + 24}
              textAnchor="middle"
            >
              {round}
            </text>
          </g>
        ))}
        <path className="graph-capacity-path" d={capacityPath} />
        <path className="graph-population-path" d={populationPath} />
        {points.map((point) => (
          <g key={point.round}>
            <circle
              className="graph-point"
              cx={x(point.round)}
              cy={y(point.deerPopulation)}
              r="7"
            />
            <text
              className="graph-point-label"
              x={x(point.round)}
              y={y(point.deerPopulation) - 13}
              textAnchor="middle"
            >
              {point.deerPopulation}
            </text>
          </g>
        ))}
        <text
          className="graph-axis-title"
          x={MARGIN.left + PLOT_WIDTH / 2}
          y={HEIGHT - 8}
          textAnchor="middle"
        >
          Simulation round
        </text>
        <text
          className="graph-axis-title"
          transform={`translate(18 ${MARGIN.top + PLOT_HEIGHT / 2}) rotate(-90)`}
          textAnchor="middle"
        >
          Number of deer
        </text>
      </svg>
      <details className="graph-data">
        <summary>View exact graph values</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Round</th>
                <th>N</th>
                <th>K</th>
                <th>Event</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.round}>
                  <td>{point.round}</td>
                  <td>{point.deerPopulation}</td>
                  <td>{point.carryingCapacity}</td>
                  <td>
                    {point.eventId
                      ? HABITAT_EVENTS[point.eventId].title
                      : point.round <= 2
                        ? "Baseline"
                        : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
