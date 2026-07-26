import { useEffect, type Dispatch } from "react";
import { buildGraphPoints } from "../app/graphData";
import type { MissionAction, MissionState } from "../app/missionState";
import {
  CLAIM_LABELS,
  getAvailableClaims,
  getMiniCerScaffold,
  validateMiniCer,
  type CapacityDirection,
  type ClaimId,
  type DemographicProcess,
  type MiniCerDraft,
} from "../learning/miniCer";
import type { EventId, ResourceKey, RoundOutcome } from "../simulation/types";
import { PopulationGraph } from "./PopulationGraph";

const RESOURCE_LABELS: Record<ResourceKey, string> = {
  food: "Food",
  water: "Water",
  space: "Habitat space",
};

const PROCESSES: DemographicProcess[] = [
  "births",
  "deaths",
  "immigration",
  "emigration",
];

export function CerPanel({
  state,
  dispatch,
}: {
  state: MissionState;
  dispatch: Dispatch<MissionAction>;
}) {
  const hasValidBaseline =
    state.cer.baselineRound !== null &&
    state.cer.baselineRound >= 0 &&
    state.cer.baselineRound <= 2;
  const effectiveCer = hasValidBaseline
    ? state.cer
    : { ...state.cer, baselineRound: 2 };
  const scaffold = getMiniCerScaffold(state.outcomes, effectiveCer);
  const validation = validateMiniCer(effectiveCer, state.outcomes);
  const showFeedback = state.cerCheckAttempts > 0 && !validation.consistent;

  useEffect(() => {
    if (!hasValidBaseline) {
      dispatch({
        type: "set-cer",
        value: { ...state.cer, baselineRound: 2 },
      });
    }
  }, [dispatch, hasValidBaseline, state.cer]);

  const update = (change: Partial<MiniCerDraft>) =>
    dispatch({ type: "set-cer", value: { ...effectiveCer, ...change } });
  const resetDependentEvidence = (change: Partial<MiniCerDraft>) =>
    update({
      ...change,
      stewardshipRound: null,
      driver: null,
      capacityDirection: null,
      processes: [],
      populationDirection: null,
    });
  const selectRound = (round: number) =>
    update({
      stewardshipRound: round,
      driver: null,
      capacityDirection: null,
      processes: [],
      populationDirection: null,
    });
  const toggleProcess = (process: DemographicProcess) => {
    if (!scaffold.positiveProcesses.includes(process)) return;
    update({
      processes: effectiveCer.processes.includes(process)
        ? effectiveCer.processes.filter((item) => item !== process)
        : [...effectiveCer.processes, process],
    });
  };

  return (
    <main className="cer-shell">
      <header className="cer-header">
        <div>
          <p className="eyebrow">Guided mini-CER</p>
          <h1 tabIndex={-1}>Use two graph points to explain your habitat</h1>
          <p>Choose a claim, then use the evidence cards that can support it.</p>
        </div>
        <span className="no-score-badge">
          Completion check - no automated science grade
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
            if (state.cerCheckAttempts > 0 && validation.consistent) {
              dispatch({ type: "complete-mission" });
            } else if (state.cerCheckAttempts >= 2) {
              dispatch({ type: "complete-mission" });
            } else {
              dispatch({ type: "check-cer-evidence" });
            }
          }}
        >
          <fieldset className="cer-fieldset">
            <legend>1. Select a claim supported by this run</legend>
            {getAvailableClaims(state.outcomes).map((claim) => (
              <Choice
                key={claim}
                name="claim"
                checked={effectiveCer.claimId === claim}
                label={CLAIM_LABELS[claim]}
                onChange={() => resetDependentEvidence({ claimId: claim })}
              />
            ))}
            {showFeedback && validation.feedback.claim ? (
              <FieldFeedback message={validation.feedback.claim} />
            ) : null}
          </fieldset>

          <section className="cer-evidence-grid cer-evidence-grid--guided" aria-label="Evidence choices">
            <label>
              2. Baseline evidence
              <select
                value={effectiveCer.baselineRound ?? ""}
                onChange={(event) =>
                  resetDependentEvidence({
                    baselineRound: Number(event.target.value),
                  })
                }
              >
                {[0, 1, 2].map((round) => {
                  const point = buildGraphPoints(state.outcomes).find(
                    (item) => item.round === round,
                  );
                  return (
                    <option key={round} value={round}>
                      Round {round}: N {point?.deerPopulation}, K {point?.carryingCapacity}
                    </option>
                  );
                })}
              </select>
            </label>
            <fieldset className="cer-supported-evidence" disabled={!effectiveCer.claimId}>
              <legend>3. Stewardship evidence</legend>
              {!effectiveCer.claimId ? (
                <p>Choose a claim first to see the rounds that support it.</p>
              ) : scaffold.supportedEvidence.length ? (
                scaffold.supportedEvidence.map((round) => (
                  <EvidenceCard
                    baselineN={scaffold.baseline?.deerPopulation ?? 30}
                    baselineK={scaffold.baseline?.carryingCapacity ?? 30}
                    checked={effectiveCer.stewardshipRound === round.round}
                    claim={effectiveCer.claimId as ClaimId}
                    key={round.round}
                    round={round}
                    onChange={() => selectRound(round.round)}
                  />
                ))
              ) : (
                <p>No completed stewardship round supports this claim with this baseline. Choose another claim or baseline.</p>
              )}
              <details className="cer-all-records">
                <summary>View all exact round records</summary>
                <ul>
                  {state.outcomes
                    .filter((round) => round.round >= 3)
                    .map((round) => (
                      <li key={round.round}>
                        Round {round.round}: N {round.deerAfter}, K {round.carryingCapacity}
                      </li>
                    ))}
                </ul>
              </details>
            </fieldset>
          </section>

          <fieldset className="cer-fieldset" disabled={!scaffold.stewardship}>
            <legend>4. Complete the causal reasoning frame</legend>
            {scaffold.stewardship && scaffold.baseline ? (
              <DerivedEvidenceCard
                baselineN={scaffold.baseline.deerPopulation}
                baselineK={scaffold.baseline.carryingCapacity}
                round={scaffold.stewardship}
              />
            ) : null}
            <label className="select-label">
              Important event or limiting resource
              <select
                value={effectiveCer.driver ?? ""}
                onChange={(event) =>
                  update({ driver: event.target.value as ResourceKey | EventId })
                }
              >
                <option value="" disabled>Choose a driver</option>
                {scaffold.drivers.map((driver) => (
                  <option key={driver} value={driver}>
                    {formatDriverChoice(driver)}
                  </option>
                ))}
              </select>
            </label>
            {showFeedback && validation.feedback.driver ? (
              <FieldFeedback message={validation.feedback.driver} />
            ) : null}
            <span className="field-label">Compared with your baseline point, K...</span>
            <div className="inline-choices">
              {(["increased", "decreased", "stayed-similar"] as CapacityDirection[]).map(
                (direction) => (
                  <Choice
                    key={direction}
                    name="capacity"
                    checked={effectiveCer.capacityDirection === direction}
                    label={direction.replace("-", " ")}
                    onChange={() => update({ capacityDirection: direction })}
                  />
                ),
              )}
            </div>
            {showFeedback && validation.feedback.capacityDirection ? (
              <FieldFeedback message={validation.feedback.capacityDirection} />
            ) : null}
            <span className="field-label">Select every process greater than zero in this round</span>
            <div className="inline-choices">
              {PROCESSES.map((process) => {
                const available = scaffold.positiveProcesses.includes(process);
                return (
                  <label className="check-choice" data-disabled={!available} key={process}>
                    <input
                      type="checkbox"
                      checked={effectiveCer.processes.includes(process)}
                      disabled={!available}
                      onChange={() => toggleProcess(process)}
                    />
                    {available ? process : `${process}: 0 this round`}
                  </label>
                );
              })}
            </div>
            {showFeedback && validation.feedback.processes ? (
              <FieldFeedback message={validation.feedback.processes} />
            ) : null}
            <span className="field-label">The population response was...</span>
            <div className="inline-choices">
              {(["increase", "decrease", "remain-stable"] as const).map((direction) => (
                <Choice
                  key={direction}
                  name="population-direction"
                  checked={effectiveCer.populationDirection === direction}
                  label={direction.replace("remain-stable", "stay near K")}
                  onChange={() => update({ populationDirection: direction })}
                />
              ))}
            </div>
            {showFeedback && validation.feedback.populationDirection ? (
              <FieldFeedback message={validation.feedback.populationDirection} />
            ) : null}
          </fieldset>

          <label className="explanation-label" htmlFor="cer-explanation">
            5. Explain the connection in your own words
            <small>20-400 characters. The app checks completion and structured consistency, not the scientific quality of your prose.</small>
          </label>
          <textarea
            id="cer-explanation"
            minLength={20}
            maxLength={400}
            rows={5}
            value={effectiveCer.explanation}
            onChange={(event) => update({ explanation: event.target.value })}
            placeholder="When the limiting resource changed, carrying capacity..."
          />
          <div className="character-count">{effectiveCer.explanation.trim().length}/400 characters</div>
          {state.cerCheckAttempts === 1 && !validation.consistent ? (
            <div className="cer-check-actions">
              <button type="submit" className="primary-button" disabled={!validation.complete}>
                Check evidence again
              </button>
              <button type="button" className="secondary-button" onClick={() => dispatch({ type: "complete-mission" })}>
                Finish with current response
              </button>
            </div>
          ) : (
            <button type="submit" className="primary-button primary-button--wide sticky-action" disabled={!validation.complete}>
              {state.cerCheckAttempts === 0
                ? "Check evidence"
                : validation.consistent
                  ? "View resilience profile"
                  : "Finish with current response"}
            </button>
          )}
          {!validation.complete ? (
            <p className="micro-note">Complete each numbered part to continue.</p>
          ) : state.cerCheckAttempts === 0 ? (
            <p className="micro-note">Check your structured selections. Your prose is checked for length only, never graded for scientific quality.</p>
          ) : validation.consistent ? (
            <p className="cer-check-success" role="status">Your claim, evidence, and structured causal record agree. You can view your resilience profile.</p>
          ) : (
            <p className="cer-check-guidance" role="status">Review the highlighted evidence connections. You may revise and check once more, or finish with your current response. The app does not grade your written explanation.</p>
          )}
        </form>
      </section>
    </main>
  );
}

function EvidenceCard({
  baselineN,
  baselineK,
  checked,
  claim,
  round,
  onChange,
}: {
  baselineN: number;
  baselineK: number;
  checked: boolean;
  claim: ClaimId;
  round: RoundOutcome;
  onChange: () => void;
}) {
  return (
    <label className="cer-evidence-card" data-selected={checked}>
      <input type="radio" name="stewardship-evidence" checked={checked} onChange={onChange} />
      <span>
        <strong>Round {round.round}: N {round.deerAfter}, K {round.carryingCapacity}</strong>
        <small>{supportReason(claim, round, baselineN, baselineK)}</small>
      </span>
    </label>
  );
}

function DerivedEvidenceCard({
  baselineN,
  baselineK,
  round,
}: {
  baselineN: number;
  baselineK: number;
  round: RoundOutcome;
}) {
  const totalDeaths =
    round.demographics.naturalDeaths +
    round.demographics.densityDeaths +
    round.demographics.eventDeaths;
  return (
    <aside className="cer-derived-evidence">
      <strong>Selected evidence</strong>
      <p>
        Baseline N {baselineN}, K {baselineK}. Round {round.round} N {round.deerAfter}, K {round.carryingCapacity}.
        {round.decision ? ` Action: ${round.decision.actionId.replace("restore-", "restore ").replace("protect-", "protect ")}.` : ""}
        {round.eventId ? ` Event: ${formatDriverChoice(round.eventId)}.` : ""}
      </p>
      <p>
        Births +{round.demographics.births}; deaths -{totalDeaths}; immigration +{round.demographics.immigration}; emigration -{round.demographics.emigration}.
      </p>
    </aside>
  );
}

function supportReason(claim: ClaimId, round: RoundOutcome, baselineN: number, baselineK: number) {
  if (claim === "capacity-changed") return `K changed from ${baselineK} to ${round.carryingCapacity}.`;
  if (claim === "overshoot") return `N ${round.deerAfter} is above K ${round.carryingCapacity}.`;
  return `N changed from ${baselineN} to ${round.deerAfter}.`;
}

function formatDriverChoice(driver: ResourceKey | EventId) {
  if (driver in RESOURCE_LABELS) return `${RESOURCE_LABELS[driver as ResourceKey]} set the limiting capacity`;
  const labels: Record<EventId, string> = {
    drought: "Drought lowered water and K",
    "severe-storm": "Severe storm reduced habitat space and K",
    "good-growing-season": "Good growing season raised food and K",
    disease: "Disease added density-dependent deaths",
    immigration: "Immigration added 5 deer; K did not change",
    emigration: "Emigration removed deer; K did not change",
  };
  return labels[driver as EventId];
}

function FieldFeedback({ message }: { message: string }) {
  return <p className="cer-field-feedback" role="alert"><strong>Check this connection:</strong> {message}</p>;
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
