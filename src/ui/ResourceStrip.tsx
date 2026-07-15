import type { ResourceCapacities, ResourceKey } from "../simulation/types";

const LABELS: Record<ResourceKey, { title: string; symbol: string }> = {
  food: { title: "Food", symbol: "F" },
  water: { title: "Water", symbol: "W" },
  space: { title: "Habitat space", symbol: "S" },
};

export function ResourceStrip({
  base,
  effective,
  limitingFactors,
}: {
  base: ResourceCapacities;
  effective: ResourceCapacities;
  limitingFactors: readonly ResourceKey[];
}) {
  return (
    <section
      className="resource-strip"
      aria-label="Habitat resource capacities"
    >
      {(Object.keys(LABELS) as ResourceKey[]).map((resource) => {
        const limiting = limitingFactors.includes(resource);
        const seasonalDifference = effective[resource] - base[resource];
        return (
          <article
            className={`resource-card resource-card--${resource} ${limiting ? "is-limiting" : ""}`}
            key={resource}
          >
            <span className="resource-symbol" aria-hidden="true">
              {LABELS[resource].symbol}
            </span>
            <div>
              <span>{LABELS[resource].title}</span>
              <strong>Supports {effective[resource]} deer</strong>
              <small>
                Base {base[resource]}
                {seasonalDifference === 0
                  ? " • no seasonal change"
                  : ` • seasonal ${seasonalDifference > 0 ? "+" : ""}${seasonalDifference}`}
              </small>
            </div>
            {limiting ? <span className="limiting-badge">Limiting</span> : null}
          </article>
        );
      })}
    </section>
  );
}
