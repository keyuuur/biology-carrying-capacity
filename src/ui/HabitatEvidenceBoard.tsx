import type {
  HabitatVisualState,
  ResourceLevel,
} from "../game/habitatScene";
import "./habitatEvidenceBoard.css";
import { DEER_PER_MARKER, habitatMarkerCount } from "./habitatVisuals";

const DEER_SLOTS = [
  [44, 41],
  [57, 51],
  [68, 39],
  [52, 66],
  [75, 61],
  [34, 60],
  [64, 73],
  [43, 77],
  [83, 47],
  [27, 45],
] as const;

const RESOURCE_LABELS: Record<ResourceLevel, string> = {
  low: "low",
  medium: "medium",
  high: "high",
};

export type HabitatEvidenceBoardProps = HabitatVisualState & {
  className?: string;
  notice?: string;
};

function DeerMarker({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="habitat-evidence-board__deer">
      <ellipse cx="0" cy="0" rx="4.4" ry="2.4" />
      <circle cx="3.6" cy="-2.2" r="1.45" />
      <path d="M-2.5 1.3v3M0 1.5v3M2 1.3v3" fill="none" />
      <circle cx="4.05" cy="-2.5" r="0.3" className="habitat-evidence-board__deer-mark" />
    </g>
  );
}

function ResourceKey({
  x,
  title,
  level,
}: {
  x: number;
  title: string;
  level: ResourceLevel;
}) {
  return (
    <g transform={`translate(${x} 9)`}>
      <rect width="25" height="10" rx="3" className="habitat-evidence-board__resource-key" />
      <text x="12.5" y="4.35" textAnchor="middle" className="habitat-evidence-board__resource-text">
        {title}
      </text>
      <text x="12.5" y="8" textAnchor="middle" className="habitat-evidence-board__resource-text">
        {RESOURCE_LABELS[level]}
      </text>
    </g>
  );
}

/**
 * The reliable visual habitat. It presents a derived snapshot only; exact N,
 * K, and resource capacities remain in the graph and numerical resource strip.
 */
export function HabitatEvidenceBoard({
  population,
  foodLevel,
  waterLevel,
  spaceLevel,
  className,
  notice,
}: HabitatEvidenceBoardProps) {
  const displayedPopulation = Number.isFinite(population)
    ? Math.max(0, population)
    : 0;
  const markerCount = habitatMarkerCount(displayedPopulation);
  const markerText = markerCount
    ? `${markerCount} deer markers represent about ${markerCount * DEER_PER_MARKER} deer`
    : "No deer markers are shown";
  const boardLabel = `Habitat board: population ${displayedPopulation} deer. ${markerText}. Food is ${foodLevel}, water is ${waterLevel}, and habitat space is ${spaceLevel}.`;

  return (
    <figure className={`habitat-evidence-board ${className ?? ""}`.trim()} role="img" aria-label={boardLabel}>
      <div className="habitat-evidence-board__summary">
        <strong>N {displayedPopulation} deer</strong>
        <span>{markerText}</span>
      </div>
      <div className="habitat-evidence-board__scene" aria-hidden="true">
        <svg viewBox="0 0 100 88" preserveAspectRatio="xMidYMid meet">
          <rect width="100" height="88" fill="#91bd74" />
          <path d="M0 0h100v21H0z" fill="#c9e7e8" />

          <g className={`habitat-evidence-board__level habitat-evidence-board__level--${spaceLevel}`}>
            <path d="M5 33h90M5 78h90M7 30v51M93 30v51" fill="none" stroke="#8b633f" strokeWidth="1.4" />
            {Array.from({ length: 13 }, (_, index) => (
              <path
                key={index}
                d={`M${10 + index * 6.6} 32v4M${10 + index * 6.6} 76v4`}
                fill="none"
                stroke="#8b633f"
                strokeWidth="1.4"
              />
            ))}
          </g>

          <g className={`habitat-evidence-board__level habitat-evidence-board__level--${foodLevel}`}>
            {Array.from({ length: 12 }, (_, index) => {
              const x = 10 + (index % 4) * 4.1;
              const y = 50 + Math.floor(index / 4) * 7;
              return (
                <path
                  key={index}
                  d={`M${x} ${y + 4}c0-4 2-6 3-7 0 3-1 5-3 7M${x + 1} ${y + 4}c1-4 4-5 5-5-1 3-3 5-5 5`}
                  fill="none"
                  stroke="#36743a"
                  strokeWidth="1.2"
                />
              );
            })}
          </g>

          <g className={`habitat-evidence-board__level habitat-evidence-board__level--${waterLevel}`}>
            <ellipse cx="82" cy="65" rx="10" ry="5.6" fill="#b99667" />
            <ellipse cx="82" cy="64.3" rx="8.6" ry="4.1" fill="#4d9dc2" />
            <path d="M76 64h12M78 62.5h8M79 66h6" fill="none" stroke="#d9f4fb" strokeWidth="0.65" />
          </g>

          {DEER_SLOTS.slice(0, markerCount).map(([x, y], index) => (
            <DeerMarker key={index} x={x} y={y} />
          ))}

          <ResourceKey x={5} title="Food" level={foodLevel} />
          <ResourceKey x={38} title="Water" level={waterLevel} />
          <ResourceKey x={71} title="Space" level={spaceLevel} />
        </svg>
      </div>
      <figcaption className="habitat-evidence-board__caption">
        {notice ?? "This board is an approximate habitat view. The graph and values are exact."}
      </figcaption>
    </figure>
  );
}
