import { useEffect, useState, type Dispatch } from "react";
import { buildGraphPoints } from "../app/graphData";
import type { MissionAction, MissionState } from "../app/missionState";
import type { ResourceLevel } from "../game/habitatScene";
import {
  calculateActionImpact,
  calculateCapacity,
  classifyPopulationChange,
} from "../simulation/carryingCapacityModel";
import {
  HABITAT_EVENTS,
  STEWARDSHIP_ACTION_LIST,
  STEWARDSHIP_ACTIONS,
} from "../simulation/catalogs";
import type { PopulationPrediction, ResourceKey } from "../simulation/types";
import { HabitatViewport } from "./HabitatViewport";
import { PopulationGraph } from "./PopulationGraph";
import { ResourceStrip } from "./ResourceStrip";

const PREDICTIONS: ReadonlyArray<{ id: PopulationPrediction; label: string }> =
  [
    { id: "increase", label: "Increase by 2 or more" },
    { id: "decrease", label: "Decrease by 2 or more" },
    { id: "remain-stable", label: "Change by no more than 1 deer (−1 to +1)" },
  ];

function resourceLevel(value: number): ResourceLevel {
  if (value <= 25) return "low";
  if (value >= 40) return "high";
  return "medium";
}

function formatFactors(factors: readonly ResourceKey[]) {
  return factors
    .map((factor) => (factor === "space" ? "habitat space" : factor))
    .join(" and ");
}

function shortPredictionLabel(prediction: PopulationPrediction) {
  return PREDICTIONS.find((item) => item.id === prediction)?.label.split(" by")[0]
    .replace("Change", "Stay near K") ?? prediction;
}

type WorkspaceView = "habitat" | "graph" | "action";

export function SimulationPanel({ state, dispatch }: {
  state: MissionState;
  dispatch: Dispatch<MissionAction>;
}) {
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>("action");
  const current = calculateCapacity(
    state.ecosystem.baseResources,
    state.ecosystem.modifiers,
  );
  const capacityRevealed = state.ecosystem.round >= 1;
  const lastOutcome = state.outcomes.at(-1);
  const points = buildGraphPoints(state.outcomes);
  const nextRound = Math.min(8, state.ecosystem.round + 1);
  const isBaseline = state.phase === "baseline";
  const baselineReview = isBaseline && state.baselineStep === "review";
  const event = state.revealedEvent
    ? HABITAT_EVENTS[state.revealedEvent]
    : null;
  const showingResolvedOutcome =
    state.phase === "stewardship" &&
    state.stewardshipStep === "resolved" &&
    Boolean(lastOutcome);
  const displayCapacity = showingResolvedOutcome
    ? lastOutcome!.carryingCapacity
    : current.carryingCapacity;
  const displayFactors = showingResolvedOutcome
    ? lastOutcome!.limitingFactors
    : current.limitingFactors;
  const displayEffective = showingResolvedOutcome
    ? lastOutcome!.effectiveResources
    : current.effectiveResources;
  const displayBase = showingResolvedOutcome
    ? lastOutcome!.stateAfter.baseResources
    : state.ecosystem.baseResources;
  const workspaceRound = showingResolvedOutcome
    ? state.ecosystem.round
    : baselineReview
      ? state.ecosystem.round
    : nextRound;
  const activity =
    lastOutcome && lastOutcome.deerAfter < lastOutcome.deerBefore
      ? "walk"
      : "idle";

  useEffect(() => {
    setWorkspaceView("action");
  }, [
    state.phase,
    state.ecosystem.round,
    state.baselineStep,
    state.stewardshipStep,
  ]);

  const shortPrompt = isBaseline
    ? baselineReview
      ? "Use the evidence to explain how a stable population still changes."
      : "Keep conditions unchanged, then resolve the round."
    : showingResolvedOutcome
      ? "Read the round story, then continue when you are ready."
      : "Choose one habitat action and predict before the event is shown.";

  return (
    <main className="game-shell">
      <header className="mission-header">
        <div>
          <p className="eyebrow">
            {isBaseline ? "Controlled baseline" : "Stewardship challenge"}
          </p>
          <h1 tabIndex={-1}>
            {isBaseline
              ? `Baseline round ${workspaceRound}${baselineReview ? " review" : ""}`
              : showingResolvedOutcome
                ? `Stewardship round ${workspaceRound} outcome`
                : `Stewardship round ${workspaceRound}`}
          </h1>
          <p>{shortPrompt}</p>
          <small className="season-disclosure">
            Season {state.seed?.classCode ?? "not entered"}
          </small>
        </div>
        <div className="status-strip" aria-label="Current mission status">
          <span>
            <small>Round</small>
            <strong>{workspaceRound}/8</strong>
          </span>
          <span>
            <small>Population N</small>
            <strong>{state.ecosystem.deerPopulation}</strong>
          </span>
          <span>
            <small>Capacity K</small>
            <strong>{capacityRevealed ? displayCapacity : "?"}</strong>
          </span>
          <span>
            <small>Limiting</small>
            <strong>
              {capacityRevealed
                ? formatFactors(displayFactors)
                : "Reveal after round 1"}
            </strong>
          </span>
        </div>
      </header>

      <div className="evidence-tabs" role="tablist" aria-label="Round workspace view">
        <button
          type="button"
          role="tab"
          aria-selected={workspaceView === "habitat"}
          onClick={() => setWorkspaceView("habitat")}
        >
          Habitat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={workspaceView === "graph"}
          onClick={() => setWorkspaceView("graph")}
        >
          Graph
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={workspaceView === "action"}
          onClick={() => setWorkspaceView("action")}
        >
          {showingResolvedOutcome ? "Outcome" : "Action"}
        </button>
      </div>

      <section className="round-workspace">
        <section
          className={`habitat-pane ${workspaceView === "habitat" ? "is-tab-visible" : ""}`}
        >
          <div className="habitat-stage">
            <HabitatViewport
              population={state.ecosystem.deerPopulation}
              foodLevel={
                capacityRevealed ? resourceLevel(displayEffective.food) : "medium"
              }
              waterLevel={
                capacityRevealed ? resourceLevel(displayEffective.water) : "medium"
              }
              spaceLevel={
                capacityRevealed ? resourceLevel(displayEffective.space) : "medium"
              }
              activity={activity}
            />
          </div>
          {capacityRevealed ? (
            <ResourceStrip
              base={displayBase}
              effective={displayEffective}
              limitingFactors={displayFactors}
            />
          ) : (
            <div className="resource-concealment" role="note">
              Resource values and the limiting factor will be revealed after
              baseline round 1 resolves.
            </div>
          )}
        </section>

        <section
          className={`graph-pane ${workspaceView === "graph" ? "is-tab-visible" : ""}`}
        >
          {capacityRevealed ? (
            <PopulationGraph points={points} />
          ) : (
            <div className="resource-concealment" role="note">
              The first N and K evidence point will appear after baseline round
              1 resolves.
            </div>
          )}
          <aside className="science-note">
            <strong>Simplified classroom model</strong>
            <p>
              K is the minimum effective resource capacity. A stable population
              still has births and deaths; they balance. Rounds are abstract
              habitat periods, not literal years.
            </p>
          </aside>
        </section>

        <section
          className={`decision-rail ${workspaceView === "action" ? "is-tab-visible" : ""}`}
          aria-live="polite"
        >
          {isBaseline ? (
            <BaselineControls state={state} dispatch={dispatch} />
          ) : (
            <StewardshipControls
              state={state}
              dispatch={dispatch}
              event={event}
            />
          )}
        </section>
      </section>

      {lastOutcome && (baselineReview || showingResolvedOutcome) ? (
        <OutcomeSummary
          outcome={lastOutcome}
          prediction={
            lastOutcome.decision?.prediction ?? state.baselinePrediction
          }
        />
      ) : null}
    </main>
  );
}

function BaselineControls({
  state,
  dispatch,
}: {
  state: MissionState;
  dispatch: Dispatch<MissionAction>;
}) {
  const round = state.ecosystem.round + 1;
  if (state.baselineStep === "review") {
    const outcome = state.outcomes.at(-1);
    return (
      <div className="decision-card baseline-review-card">
        <p className="eyebrow">Baseline round {state.ecosystem.round} resolved</p>
        <h2>Stability includes turnover</h2>
        <p>
          {outcome
            ? `K was ${outcome.carryingCapacity}, limited by ${formatFactors(outcome.limitingFactors)}. ${outcome.demographics.births} births balanced ${outcome.demographics.naturalDeaths + outcome.demographics.densityDeaths} deaths, leaving N at ${outcome.deerAfter}.`
            : "Review the revealed carrying capacity and demographic record."}
        </p>
        <button
          className="primary-button primary-button--wide sticky-action"
          type="button"
          onClick={() => dispatch({ type: "continue-baseline" })}
        >
          {state.ecosystem.round === 2
            ? "Begin stewardship"
            : "Continue to baseline round 2"}
        </button>
      </div>
    );
  }
  return (
    <div className="decision-card">
      <p className="eyebrow">No action or event</p>
      <h2>Run baseline round {round}</h2>
      <p>
        Keep conditions unchanged. Resolve the round to discover K, its
        limiting resource, and how births and deaths can still balance.
      </p>
      <button
        className="primary-button primary-button--wide"
        type="button"
        onClick={() => dispatch({ type: "run-baseline-round" })}
      >
        Resolve baseline round {round}
      </button>
    </div>
  );
}

function StewardshipControls({
  state,
  dispatch,
  event,
}: {
  state: MissionState;
  dispatch: Dispatch<MissionAction>;
  event: (typeof HABITAT_EVENTS)[keyof typeof HABITAT_EVENTS] | null;
}) {
  if (state.stewardshipStep === "choose") {
    return (
      <div className="decision-card">
        <p className="eyebrow">Step 1 of 3</p>
        <h2>Choose one action</h2>
        <fieldset className="action-fieldset">
          <legend className="sr-only">Stewardship action</legend>
          {STEWARDSHIP_ACTION_LIST.map((action) => {
            const disabled =
              state.ecosystem.baseResources[action.resource] >= 50;
            return (
              <label
                className="action-option"
                key={action.id}
                data-selected={state.decisionDraft.actionId === action.id}
              >
                <input
                  type="radio"
                  name="action"
                  checked={state.decisionDraft.actionId === action.id}
                  disabled={disabled}
                  onChange={() =>
                    dispatch({ type: "choose-action", value: action.id })
                  }
                />
                <span>
                  <strong>{action.title}</strong>
                  <small>
                    {action.resource === "space" ? "Habitat space" : action.resource} +5 capacity
                  </small>
                  {disabled ? <em>Maximum reached</em> : null}
                </span>
              </label>
            );
          })}
        </fieldset>
        <fieldset className="prediction-fieldset compact">
          <legend>Predict the population response</legend>
          {PREDICTIONS.map((prediction) => (
            <label className="prediction-option" key={prediction.id}>
              <input
                type="radio"
                name="round-prediction"
                checked={state.decisionDraft.prediction === prediction.id}
                onChange={() =>
                  dispatch({
                    type: "set-stewardship-prediction",
                    value: prediction.id,
                  })
                }
              />
              <span aria-label={prediction.label}>
                {shortPredictionLabel(prediction.id)}
              </span>
            </label>
          ))}
        </fieldset>
        <button
          type="button"
          className="primary-button primary-button--wide sticky-action"
          disabled={
            !state.decisionDraft.actionId || !state.decisionDraft.prediction
          }
          onClick={() => dispatch({ type: "commit-decision" })}
        >
          Commit action and prediction
        </button>
        <p className="micro-note">
          The shared event stays hidden until both choices are committed.
        </p>
      </div>
    );
  }

  if (state.stewardshipStep === "committed") {
    const decision = state.committedDecision;
    return (
      <div className="decision-card die-card">
        <p className="eyebrow">Step 2 of 3</p>
        <div className="die" aria-hidden="true">
          ?
        </div>
        <h2>Choices locked</h2>
        {decision ? (
          <dl className="locked-choice-summary">
            <div>
              <dt>Action</dt>
              <dd>{STEWARDSHIP_ACTIONS[decision.actionId].title}</dd>
            </div>
            <div>
              <dt>Prediction</dt>
              <dd>
                {shortPredictionLabel(decision.prediction)}
              </dd>
            </div>
          </dl>
        ) : null}
        <p>
          Your class code already fixed the event order. Reveal this round’s die
          without rerolling.
        </p>
        <button
          type="button"
          className="primary-button primary-button--wide"
          onClick={() => dispatch({ type: "reveal-event" })}
        >
          Reveal shared event
        </button>
      </div>
    );
  }

  if (state.stewardshipStep === "revealed" && event) {
    return (
      <div className="decision-card event-card">
        <p className="eyebrow">Step 3 of 3 · die face {event.dieFace}</p>
        <div className="die" aria-label={`Die face ${event.dieFace}`}>
          {event.dieFace}
        </div>
        <h2>{event.title}</h2>
        <strong>{event.classificationLabel}</strong>
        <p>{event.description}</p>
        <p className="event-effect">{event.effectLabel}</p>
        <button
          type="button"
          className="primary-button primary-button--wide"
          onClick={() => dispatch({ type: "resolve-stewardship-round" })}
        >
          Resolve round
        </button>
      </div>
    );
  }

  const outcome = state.outcomes.at(-1);
  return (
    <div className="decision-card">
      <p className="eyebrow">Round resolved</p>
      <h2>
        {outcome
          ? `Population ${classifyPopulationChange(outcome.deerBefore, outcome.deerAfter).replace("remain-stable", "changed by no more than 1 deer")}`
          : "Outcome recorded"}
      </h2>
      <p>
        Review the causal record below, then continue. Your event sequence
        cannot change on refresh.
      </p>
      <button
        type="button"
        className="primary-button primary-button--wide sticky-action"
        onClick={() => dispatch({ type: "continue-stewardship" })}
      >
        {state.ecosystem.round === 8
          ? "Build mini-CER"
          : `Continue to round ${state.ecosystem.round + 1}`}
      </button>
    </div>
  );
}

function OutcomeSummary({
  outcome,
  prediction,
}: {
  outcome: MissionState["outcomes"][number];
  prediction: PopulationPrediction | null;
}) {
  const totalDeaths =
    outcome.demographics.naturalDeaths +
    outcome.demographics.densityDeaths +
    outcome.demographics.eventDeaths;
  const actual = classifyPopulationChange(
    outcome.deerBefore,
    outcome.deerAfter,
  );
  const event = outcome.eventId ? HABITAT_EVENTS[outcome.eventId] : null;
  const startingCapacity = calculateCapacity(
    outcome.stateBefore.baseResources,
    outcome.stateBefore.modifiers,
  );
  const actionImpact = calculateActionImpact(outcome);
  const gap = outcome.deerAfter - outcome.carryingCapacity;
  const action = outcome.decision
    ? STEWARDSHIP_ACTIONS[outcome.decision.actionId]
    : null;
  return (
    <aside className="outcome-summary" role="status" aria-live="polite">
      <div>
        <p className="eyebrow">Round {outcome.round} causal record</p>
        <h2>
          N {outcome.deerBefore} → {outcome.deerAfter}; K{" "}
          {outcome.carryingCapacity}
        </h2>
      </div>
      <section className="round-story">
        <p className="eyebrow">Round {outcome.round} story</p>
        <h3>
          N {outcome.deerBefore} to {outcome.deerAfter}; K{" "}
          {startingCapacity.carryingCapacity} to {outcome.carryingCapacity}
        </h3>
        <dl className="round-story-facts">
          <div>
            <dt>Prediction</dt>
            <dd>
              {prediction === actual
                ? "Matched"
                : `Actual: ${shortPredictionLabel(actual)}`}
            </dd>
          </div>
          <div>
            <dt>Action</dt>
            <dd>{action?.title ?? "No action"}</dd>
          </div>
          <div>
            <dt>Event</dt>
            <dd>{event?.title ?? "No event"}</dd>
          </div>
        </dl>
        <p className="round-story-sentence">
          {event ? `${event.title} occurred. ` : "No event occurred. "}
          {formatFactors(outcome.limitingFactors)} set K at {outcome.carryingCapacity};{" "}
          {outcome.demographics.births} births and {totalDeaths} deaths changed N to{" "}
          {outcome.deerAfter}.
        </p>
        <details>
          <summary>Why did K change?</summary>
          <p>
            {actionImpact
              ? `${action?.title} changed ${formatFactors([actionImpact.resource])} from ${actionImpact.baseResourceBefore} to ${actionImpact.baseResourceAfter}, changing K by ${actionImpact.carryingCapacityDelta >= 0 ? "+" : ""}${actionImpact.carryingCapacityDelta} under this event.`
              : "No stewardship action changed a base resource this round."}{" "}
            {event?.effectLabel ?? "The controlled baseline had no event effect."}
          </p>
        </details>
        <details>
          <summary>Why did N change?</summary>
          <p>
            {outcome.demographics.births} births, {outcome.demographics.naturalDeaths} natural deaths,
            and {outcome.demographics.densityDeaths} crowding deaths were resolved.
            {outcome.demographics.eventDeaths
              ? ` The event added ${outcome.demographics.eventDeaths} deaths.`
              : ""}
            {outcome.demographics.immigration
              ? ` Immigration added ${outcome.demographics.immigration} deer.`
              : ""}
            {outcome.demographics.emigration
              ? ` Emigration removed ${outcome.demographics.emigration} deer.`
              : ""}
          </p>
        </details>
      </section>
      <details className="complete-round-record">
        <summary>View complete round record</summary>
        <dl className="demographic-grid">
        <div>
          <dt>Starting N</dt>
          <dd>{outcome.deerBefore}</dd>
        </div>
        <div>
          <dt>Starting K</dt>
          <dd>{startingCapacity.carryingCapacity}</dd>
        </div>
        <div>
          <dt>Starting limiter</dt>
          <dd>{formatFactors(startingCapacity.limitingFactors)}</dd>
        </div>
        <div>
          <dt>Action</dt>
          <dd>{action?.title ?? "None"}</dd>
        </div>
        <div>
          <dt>Base change</dt>
          <dd>
            {actionImpact
              ? `${formatFactors([actionImpact.resource])} ${actionImpact.baseResourceBefore} → ${actionImpact.baseResourceAfter}`
              : "None"}
          </dd>
        </div>
        <div>
          <dt>Action effect on K</dt>
          <dd>
            {actionImpact
              ? `${actionImpact.carryingCapacityWithoutAction} → ${actionImpact.carryingCapacityWithAction} (${actionImpact.carryingCapacityDelta >= 0 ? "+" : ""}${actionImpact.carryingCapacityDelta})`
              : "None"}
          </dd>
        </div>
        <div>
          <dt>Event</dt>
          <dd>{event?.title ?? "None"}</dd>
        </div>
        <div>
          <dt>Event type</dt>
          <dd>{event?.classificationLabel ?? "Controlled baseline"}</dd>
        </div>
        <div>
          <dt>Event effect</dt>
          <dd>{event?.effectLabel ?? "No event effect"}</dd>
        </div>
        <div>
          <dt>Resolved K</dt>
          <dd>{outcome.carryingCapacity}</dd>
        </div>
        <div>
          <dt>Resolved limiter</dt>
          <dd>{formatFactors(outcome.limitingFactors)}</dd>
        </div>
        <div>
          <dt>Births</dt>
          <dd>+{outcome.demographics.births}</dd>
        </div>
        <div>
          <dt>Natural deaths</dt>
          <dd>−{outcome.demographics.naturalDeaths}</dd>
        </div>
        <div>
          <dt>Crowding deaths</dt>
          <dd>−{outcome.demographics.densityDeaths}</dd>
        </div>
        <div>
          <dt>Event deaths</dt>
          <dd>−{outcome.demographics.eventDeaths}</dd>
        </div>
        <div>
          <dt>Immigration</dt>
          <dd>+{outcome.demographics.immigration}</dd>
        </div>
        <div>
          <dt>Emigration</dt>
          <dd>−{outcome.demographics.emigration}</dd>
        </div>
        <div>
          <dt>Final N</dt>
          <dd>{outcome.deerAfter}</dd>
        </div>
        <div>
          <dt>N − K gap</dt>
          <dd>{gap > 0 ? `+${gap}` : gap}</dd>
        </div>
      </dl>
      {event &&
      (outcome.eventId === "drought" || outcome.eventId === "severe-storm") ? (
        <p className="causal-distinction">
          <strong>{event.title} was a density-independent resource shock.</strong>{" "}
          It changed habitat conditions regardless of herd size. The{" "}
          {outcome.demographics.densityDeaths} crowding deaths that followed
          were density-dependent because they increased with population pressure
          relative to K.
        </p>
      ) : null}
      <p>
        <strong>
          {prediction === actual
            ? "Prediction matched the model."
            : `The model result was ${actual.replace("remain-stable", "a change of no more than 1 deer")}.`}
        </strong>{" "}
        {event ? `${event.title} occurred. ` : ""}With{" "}
        {formatFactors(outcome.limitingFactors)} limiting K to{" "}
        {outcome.carryingCapacity}, {outcome.demographics.births} births and{" "}
        {totalDeaths} deaths
        {outcome.demographics.immigration
          ? ` plus ${outcome.demographics.immigration} immigrants`
          : ""}
        {outcome.demographics.emigration
          ? ` minus ${outcome.demographics.emigration} deer that emigrated`
          : ""}{" "}
        produced N = {outcome.deerAfter}.
      </p>
      </details>
    </aside>
  );
}
