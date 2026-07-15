import type { Dispatch } from "react";
import { buildGraphPoints } from "../app/graphData";
import type { MissionAction, MissionState } from "../app/missionState";
import {
  CLAIM_LABELS,
  getAvailableClaims,
  validateMiniCer,
  type CapacityDirection,
  type DemographicProcess,
  type MiniCerDraft,
} from "../learning/miniCer";
import { HABITAT_EVENTS } from "../simulation/catalogs";
import type { EventId, ResourceKey } from "../simulation/types";
import { PopulationGraph } from "./PopulationGraph";

const RESOURCE_LABELS: Record<ResourceKey, string> = {
  food: "Food",
  water: "Water",
  space: "Habitat space",
};

export function CerPanel({
  state,
  dispatch,
}: {
  state: MissionState;
  dispatch: Dispatch<MissionAction>;
}) {
  const validation = validateMiniCer(state.cer, state.outcomes);
  const stewardshipOutcome = state.outcomes.find(
    (round) => round.round === state.cer.stewardshipRound,
  );
  const update = (change: Partial<MiniCerDraft>) =>
    dispatch({ type: "set-cer", value: { ...state.cer, ...change } });
  const toggleProcess = (process: DemographicProcess) => {
    const processes = state.cer.processes.includes(process)
      ? state.cer.processes.filter((item) => item !== process)
      : [...state.cer.processes, process];
    update({ processes });
  };
  const driverChoices: Array<{ value: ResourceKey | EventId; label: string }> =
    stewardshipOutcome
      ? [
          ...stewardshipOutcome.limitingFactors.map((resource) => ({
            value: resource,
            label: `${RESOURCE_LABELS[resource]} was limiting`,
          })),
          ...(stewardshipOutcome.eventId
            ? [
                {
                  value: stewardshipOutcome.eventId,
                  label: `${HABITAT_EVENTS[stewardshipOutcome.eventId].title} event`,
                },
              ]
            : []),
        ]
      : [];

  return (
    <main className="cer-shell">
      <header className="cer-header">
        <div>
          <p className="eyebrow">Guided mini-CER</p>
          <h1 tabIndex={-1}>Use two graph points to explain your habitat</h1>
          <p>
            Select a valid claim and connect the limiting resource or event to
            K, demographics, and the population response.
          </p>
        </div>
        <span className="no-score-badge">
          Completion check · no automated science grade
        </span>
      </header>
      <section className="cer-layout">
        <PopulationGraph
          points={buildGraphPoints(state.outcomes)}
          title="Choose evidence from N and K"
        />
        <form
          className="cer-form"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "complete-mission" });
          }}
        >
          <fieldset className="cer-fieldset">
            <legend>1. Select a claim supported by this run</legend>
            {getAvailableClaims(state.outcomes).map((claim) => (
              <Choice
                key={claim}
                name="claim"
                checked={state.cer.claimId === claim}
                label={CLAIM_LABELS[claim]}
                onChange={() => update({ claimId: claim })}
              />
            ))}
          </fieldset>

          <div className="cer-evidence-grid">
            <label>
              2. Baseline evidence
              <select
                value={state.cer.baselineRound ?? ""}
                onChange={(event) =>
                  update({ baselineRound: Number(event.target.value) })
                }
              >
                <option value="" disabled>
                  Choose round 0–2
                </option>
                {[0, 1, 2].map((round) => {
                  const point = buildGraphPoints(state.outcomes).find(
                    (item) => item.round === round,
                  );
                  return (
                    <option key={round} value={round}>
                      Round {round}: N {point?.deerPopulation}, K{" "}
                      {point?.carryingCapacity}
                    </option>
                  );
                })}
              </select>
            </label>
            <label>
              3. Stewardship evidence
              <select
                value={state.cer.stewardshipRound ?? ""}
                onChange={(event) =>
                  update({
                    stewardshipRound: Number(event.target.value),
                    driver: null,
                  })
                }
              >
                <option value="" disabled>
                  Choose round 3–8
                </option>
                {state.outcomes
                  .filter((round) => round.round >= 3)
                  .map((round) => (
                    <option key={round.round} value={round.round}>
                      Round {round.round}: N {round.deerAfter}, K{" "}
                      {round.carryingCapacity}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <fieldset className="cer-fieldset" disabled={!stewardshipOutcome}>
            <legend>4. Complete the causal reasoning frame</legend>
            {stewardshipOutcome ? (
              <p className="cer-round-accounting">
                Round {stewardshipOutcome.round} record:{" "}
                {stewardshipOutcome.demographics.births} births,{" "}
                {stewardshipOutcome.demographics.naturalDeaths +
                  stewardshipOutcome.demographics.densityDeaths +
                  stewardshipOutcome.demographics.eventDeaths}{" "}
                deaths, {stewardshipOutcome.demographics.immigration}{" "}
                immigrants, and {stewardshipOutcome.demographics.emigration}{" "}
                emigrants.
              </p>
            ) : null}
            <label className="select-label">
              Important event or limiting resource
              <select
                value={state.cer.driver ?? ""}
                onChange={(event) =>
                  update({
                    driver: event.target.value as ResourceKey | EventId,
                  })
                }
              >
                <option value="" disabled>
                  Choose a driver
                </option>
                {driverChoices.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </label>
            <span className="field-label">
              Compared with your baseline point, K…
            </span>
            <div className="inline-choices">
              {(
                [
                  "increased",
                  "decreased",
                  "stayed-similar",
                ] as CapacityDirection[]
              ).map((direction) => (
                <Choice
                  key={direction}
                  name="capacity"
                  checked={state.cer.capacityDirection === direction}
                  label={direction.replace("-", " ")}
                  onChange={() => update({ capacityDirection: direction })}
                />
              ))}
            </div>
            <span className="field-label">
              Select every process greater than zero in the round record
            </span>
            <div className="inline-choices">
              {(
                [
                  "births",
                  "deaths",
                  "immigration",
                  "emigration",
                ] as DemographicProcess[]
              ).map((process) => (
                <label className="check-choice" key={process}>
                  <input
                    type="checkbox"
                    checked={state.cer.processes.includes(process)}
                    onChange={() => toggleProcess(process)}
                  />
                  {process}
                </label>
              ))}
            </div>
            <span className="field-label">The population response was…</span>
            <div className="inline-choices">
              {(["increase", "decrease", "remain-stable"] as const).map(
                (direction) => (
                  <Choice
                    key={direction}
                    name="population-direction"
                    checked={state.cer.populationDirection === direction}
                    label={direction.replace(
                      "remain-stable",
                      "change by no more than 1 deer",
                    )}
                    onChange={() => update({ populationDirection: direction })}
                  />
                ),
              )}
            </div>
          </fieldset>

          <label className="explanation-label" htmlFor="cer-explanation">
            5. Explain the connection in your own words{" "}
            <small>
              20–400 characters. The app checks completion and structured
              consistency, not the scientific quality of your prose.
            </small>
          </label>
          <textarea
            id="cer-explanation"
            minLength={20}
            maxLength={400}
            rows={5}
            value={state.cer.explanation}
            onChange={(event) => update({ explanation: event.target.value })}
            placeholder="When the limiting resource changed, carrying capacity…"
          />
          <div className="character-count">
            {state.cer.explanation.trim().length}/400 characters
          </div>
          <button
            type="submit"
            className="primary-button primary-button--wide sticky-action"
            disabled={!validation.complete}
          >
            View resilience profile
          </button>
          {!validation.complete ? (
            <p className="micro-note">
              Complete each numbered part to continue.
            </p>
          ) : (
            <p className="micro-note">
              Ready. Your selections will be checked for internal consistency.
            </p>
          )}
        </form>
      </section>
    </main>
  );
}

function Choice({
  name,
  checked,
  label,
  onChange,
}: {
  name: string;
  checked: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <label className="cer-choice">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span>{label}</span>
    </label>
  );
}
