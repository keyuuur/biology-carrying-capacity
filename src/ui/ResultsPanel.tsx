import { useRef, useState } from "react";
import { buildGraphPoints } from "../app/graphData";
import type { MissionState } from "../app/missionState";
import { CLAIM_LABELS, validateMiniCer } from "../learning/miniCer";
import { calculateResilience } from "../learning/resilience";
import {
  createAnonymousResult,
  formatAnonymousReport,
  type AnonymousResult,
} from "../learning/resultSchema";
import { HABITAT_EVENTS, STEWARDSHIP_ACTIONS } from "../simulation/catalogs";
import {
  calculateActionImpact,
  classifyPopulationChange,
} from "../simulation/carryingCapacityModel";
import type { RoundOutcome } from "../simulation/types";
import { PopulationGraph } from "./PopulationGraph";

const STATUS_LABELS = {
  strong: "Strong",
  developing: "Developing",
  "needs-attention": "Needs attention",
} as const;
const OVERALL_LABELS = {
  resilient: "Resilient",
  recovering: "Recovering",
  "needs-another-strategy": "Needs another strategy",
} as const;

export function ResultsPanel({
  state,
  previousResult,
  onReplay,
  onNewCode,
  onClear,
}: {
  state: MissionState;
  previousResult: AnonymousResult | null;
  onReplay: () => void;
  onNewCode: () => void;
  onClear: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState("");
  const [showManualReport, setShowManualReport] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const reportRef = useRef<HTMLTextAreaElement>(null);
  const validation = validateMiniCer(state.cer, state.outcomes);
  const resilience = calculateResilience(
    state.outcomes,
    state.ecosystem,
    validation,
  );
  const result = createAnonymousResult(state, resilience);
  const reportText = formatAnonymousReport(result);
  const final = state.outcomes.at(-1);

  const copyReport = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(reportText);
      setCopyStatus("Anonymous report copied.");
      setShowManualReport(false);
    } catch {
      setCopyStatus(
        "Copy was blocked by this browser. Use the exact report text shown below.",
      );
      setShowManualReport(true);
    }
  };

  const selectReportText = () => {
    reportRef.current?.focus();
    reportRef.current?.select();
    reportRef.current?.setSelectionRange(0, reportText.length);
    setCopyStatus("Report text selected. Use your device's Copy command.");
  };

  return (
    <main className="results-shell">
      <header className="results-hero">
        <p className="eyebrow">
          Mission complete - class code {state.seed?.classCode}
        </p>
        <h1 tabIndex={-1}>{OVERALL_LABELS[resilience.overall]}</h1>
        <p>
          A qualitative resilience profile, not a score or ranking. Your exact
          evidence is available below.
        </p>
        <div className="result-stat-row" aria-label="Final mission values">
          <div>
            <span>Final population N</span>
            <strong>{final?.deerAfter}</strong>
          </div>
          <div>
            <span>Final capacity K</span>
            <strong>{final?.carryingCapacity}</strong>
          </div>
          <div>
            <span>Model version</span>
            <strong>{state.simulationVersion}</strong>
          </div>
          <div>
            <span>Privacy</span>
            <strong>On-device</strong>
          </div>
        </div>
      </header>

      <section className="results-primary-grid" aria-label="Mission evidence">
        <PopulationGraph
          points={buildGraphPoints(state.outcomes)}
          title="Completed N and K graph"
        />
        <MiniCerSummary state={state} />
      </section>

      <div className="results-actions results-actions--primary">
        <button type="button" className="secondary-button" onClick={copyReport}>
          Copy anonymous report
        </button>
        <button type="button" className="secondary-button" onClick={onReplay}>
          Replay this class season
        </button>
        <button type="button" className="primary-button" onClick={onNewCode}>
          Enter another class code
        </button>
      </div>
      {copyStatus ? (
        <p className="copy-status" role="status">
          {copyStatus}
        </p>
      ) : null}

      <details className="resilience-disclosure panel">
        <summary>
          <span>Explore your four resilience dimensions</span>
          <span className="resilience-disclosure-summary">
            {summarizeDimensions(resilience.dimensions)}
          </span>
        </summary>
        <section className="resilience-grid" aria-label="Resilience profile">
          {resilience.dimensions.map((dimension) => (
            <article
              className={`profile-card profile-card--${dimension.status}`}
              key={dimension.id}
            >
              <span>{STATUS_LABELS[dimension.status]}</span>
              <h2>{dimension.title}</h2>
              <p>{dimension.detail}</p>
            </article>
          ))}
        </section>
      </details>

      <RoundExplorer outcomes={state.outcomes} />

      <aside className="science-guardrail">
        <strong>Model guardrail</strong>
        <p>
          Carrying capacity changes with conditions and is not a fixed wall.
          Resource loss changes K; it does not instantly set N equal to K.
          Migration changes N without changing K. Visible deer are approximate.
        </p>
      </aside>

      {previousResult &&
      previousResult.runId !== result.runId &&
      previousResult.classCode === result.classCode ? (
        <ComparisonPanel previous={previousResult} current={result} />
      ) : null}

      {showManualReport ? (
        <section className="manual-report panel" aria-labelledby="manual-report-title">
          <h2 id="manual-report-title">Anonymous report text</h2>
          <p>
            The browser could not copy automatically. This is the exact same
            anonymous report. On a shared device, clear the clipboard after
            sending or saving it.
          </p>
          <textarea
            ref={reportRef}
            readOnly
            rows={14}
            value={reportText}
            aria-label="Exact anonymous report text"
          />
          <button
            type="button"
            className="secondary-button"
            onClick={selectReportText}
          >
            Select report text
          </button>
        </section>
      ) : null}
      <div className="clear-result">
        {!confirmClear ? (
          <button type="button" onClick={() => setConfirmClear(true)}>
            Clear saved result
          </button>
        ) : (
          <>
            <span>This removes this device's saved mission and report.</span>
            <button type="button" onClick={onClear}>
              Confirm clear
            </button>
            <button type="button" onClick={() => setConfirmClear(false)}>
              Cancel
            </button>
          </>
        )}
      </div>
    </main>
  );
}

function MiniCerSummary({ state }: { state: MissionState }) {
  return (
    <article className="report-card mini-cer-summary">
      <p className="eyebrow">Your mini-CER</p>
      <h2>{state.cer.claimId ? CLAIM_LABELS[state.cer.claimId] : "Claim"}</h2>
      <p>{state.cer.explanation}</p>
      <dl>
        <div>
          <dt>Evidence</dt>
          <dd>
            {formatEvidence(state, state.cer.baselineRound)} and{" "}
            {formatEvidence(state, state.cer.stewardshipRound)}
          </dd>
        </div>
        <div>
          <dt>Driver</dt>
          <dd>{formatIdentifier(state.cer.driver)}</dd>
        </div>
        <div>
          <dt>Capacity</dt>
          <dd>{formatIdentifier(state.cer.capacityDirection)}</dd>
        </div>
        <div>
          <dt>Processes</dt>
          <dd>{state.cer.processes.length ? state.cer.processes.join(", ") : "None"}</dd>
        </div>
        <div>
          <dt>Population response</dt>
          <dd>{formatIdentifier(state.cer.populationDirection)}</dd>
        </div>
      </dl>
      <p className="micro-note">
        The app checked completion and structured consistency only. It did not
        grade your prose scientifically.
      </p>
    </article>
  );
}

function RoundExplorer({ outcomes }: { outcomes: RoundOutcome[] }) {
  return (
    <section className="round-explorer panel" aria-labelledby="round-explorer-title">
      <div>
        <p className="eyebrow">Round-by-round evidence</p>
        <h2 id="round-explorer-title">Explore each habitat period</h2>
        <p>Open a round to see its choice, event, resources, and accounting.</p>
      </div>
      <div className="round-explorer-list">
        {outcomes.map((round) => (
          <details className="round-explorer-row" key={round.round}>
            <summary>
              <span>Round {round.round}</span>
              <span>{round.eventId ? HABITAT_EVENTS[round.eventId].title : "Baseline"}</span>
              <span>N {formatSignedChange(round.deerAfter - round.deerBefore)}</span>
              <span>K {round.carryingCapacity}</span>
            </summary>
            <RoundDetail round={round} />
          </details>
        ))}
      </div>
      <details className="complete-data-disclosure">
        <summary>View complete data table</summary>
        <div className="table-scroll">
          <table>
            <caption>Complete stewardship and demographic record</caption>
            <thead>
              <tr>
                <th>Round</th>
                <th>Action</th>
                <th>Prediction / actual</th>
                <th>Event</th>
                <th>Effective resources</th>
                <th>Limiting factors</th>
                <th>Action effect on K</th>
                <th>K</th>
                <th>N before</th>
                <th>Births</th>
                <th>Natural deaths</th>
                <th>Crowding deaths</th>
                <th>Event deaths</th>
                <th>Immigration</th>
                <th>Emigration</th>
                <th>N after</th>
              </tr>
            </thead>
            <tbody>
              {outcomes.map((round) => (
                <CompleteDataRow key={round.round} round={round} />
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function RoundDetail({ round }: { round: RoundOutcome }) {
  const totalDeaths =
    round.demographics.naturalDeaths +
    round.demographics.densityDeaths +
    round.demographics.eventDeaths;
  return (
    <div className="round-explorer-detail">
      <dl>
        <div>
          <dt>Action</dt>
          <dd>{formatAction(round)}</dd>
        </div>
        <div>
          <dt>Prediction / actual</dt>
          <dd>
            {round.decision
              ? `${formatIdentifier(round.decision.prediction)} / ${formatIdentifier(classifyPopulationChange(round.deerBefore, round.deerAfter))}`
              : "No prediction / remain stable"}
          </dd>
        </div>
        <div>
          <dt>Effective resources</dt>
          <dd>{formatResources(round)}</dd>
        </div>
        <div>
          <dt>Action effect on K</dt>
          <dd>{formatActionKImpact(round)}</dd>
        </div>
        <div>
          <dt>Limiting factor</dt>
          <dd>{round.limitingFactors.join(", ")}</dd>
        </div>
      </dl>
      <p className="round-accounting">
        Started N {round.deerBefore}. Births +{round.demographics.births}; natural
        deaths -{round.demographics.naturalDeaths}; crowding deaths -
        {round.demographics.densityDeaths}; event deaths -
        {round.demographics.eventDeaths}; immigration +
        {round.demographics.immigration}; emigration -
        {round.demographics.emigration}. Ended N {round.deerAfter} with K {round.carryingCapacity}.
        Total deaths: {totalDeaths}.
      </p>
    </div>
  );
}

function CompleteDataRow({ round }: { round: RoundOutcome }) {
  return (
    <tr>
      <td>{round.round}</td>
      <td>{formatAction(round)}</td>
      <td>
        {round.decision
          ? `${formatIdentifier(round.decision.prediction)} / ${formatIdentifier(classifyPopulationChange(round.deerBefore, round.deerAfter))}`
          : "No prediction / remain stable"}
      </td>
      <td>{round.eventId ? HABITAT_EVENTS[round.eventId].title : "None"}</td>
      <td>{formatResources(round)}</td>
      <td>{round.limitingFactors.join(", ")}</td>
      <td>{formatActionKImpact(round)}</td>
      <td>{round.carryingCapacity}</td>
      <td>{round.deerBefore}</td>
      <td>{round.demographics.births}</td>
      <td>{round.demographics.naturalDeaths}</td>
      <td>{round.demographics.densityDeaths}</td>
      <td>{round.demographics.eventDeaths}</td>
      <td>{round.demographics.immigration}</td>
      <td>{round.demographics.emigration}</td>
      <td>{round.deerAfter}</td>
    </tr>
  );
}

function ComparisonPanel({
  previous,
  current,
}: {
  previous: AnonymousResult;
  current: AnonymousResult;
}) {
  const previousFinal = previous.rounds.at(-1);
  const currentFinal = current.rounds.at(-1);
  const previousStewardship = previous.rounds.filter((round) => round.round >= 3);
  const currentStewardship = current.rounds.filter((round) => round.round >= 3);
  const changedActions = currentStewardship.filter((round, index) => {
    const prior = previousStewardship[index];
    return prior?.decision?.actionId !== round.decision?.actionId;
  }).length;
  return (
    <section
      className="comparison-panel panel"
      aria-labelledby="comparison-title"
    >
      <div>
        <p className="eyebrow">Same class season comparison</p>
        <h2 id="comparison-title">What changed when your strategy changed?</h2>
        <p>
          The class code and event order stayed the same. You changed{" "}
          {changedActions} of 6 stewardship actions.
        </p>
      </div>
      <div className="comparison-grid">
        <span>
          <small>Previous final N / K</small>
          <strong>
            {previousFinal?.deerAfter} / {previousFinal?.carryingCapacity}
          </strong>
        </span>
        <span>
          <small>Current final N / K</small>
          <strong>
            {currentFinal?.deerAfter} / {currentFinal?.carryingCapacity}
          </strong>
        </span>
        <span>
          <small>Previous profile</small>
          <strong>{OVERALL_LABELS[previous.resilience.overall]}</strong>
        </span>
        <span>
          <small>Current profile</small>
          <strong>{OVERALL_LABELS[current.resilience.overall]}</strong>
        </span>
      </div>
      <details className="comparison-data-disclosure">
        <summary>View round-by-round comparison</summary>
        <div className="table-scroll">
          <table>
            <caption>Previous and current strategy comparison</caption>
            <thead>
              <tr>
                <th>Round</th>
                <th>Previous / current action</th>
                <th>Prediction / actual direction</th>
                <th>Action effect on K</th>
                <th>Previous / current K</th>
                <th>Previous / current N</th>
              </tr>
            </thead>
            <tbody>
              {currentStewardship.map((round, index) => {
                const prior = previousStewardship[index];
                return (
                  <tr key={round.round}>
                    <td>{round.round}</td>
                    <td>
                      {formatAction(prior)} / {formatAction(round)}
                    </td>
                    <td>
                      {formatPredictionAndActual(prior)} / {formatPredictionAndActual(round)}
                    </td>
                    <td>
                      {prior ? formatActionKImpact(prior) : "None"} /{" "}
                      {formatActionKImpact(round)}
                    </td>
                    <td>
                      {prior?.carryingCapacity ?? "-"} / {round.carryingCapacity}
                    </td>
                    <td>
                      {prior?.deerAfter ?? "-"} / {round.deerAfter}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function formatEvidence(state: MissionState, roundNumber: number | null) {
  if (roundNumber === 0) return "Round 0: N 30, K 30";
  const round = state.outcomes.find((item) => item.round === roundNumber);
  return round
    ? `Round ${round.round}: N ${round.deerAfter}, K ${round.carryingCapacity}`
    : "Evidence not selected";
}

function formatAction(round: RoundOutcome | undefined) {
  return round?.decision
    ? STEWARDSHIP_ACTIONS[round.decision.actionId].title
    : "Baseline";
}

function formatActionKImpact(round: RoundOutcome) {
  const impact = calculateActionImpact(round);
  return impact
    ? `${impact.carryingCapacityWithoutAction} -> ${impact.carryingCapacityWithAction} (${impact.carryingCapacityDelta >= 0 ? "+" : ""}${impact.carryingCapacityDelta})`
    : "None";
}

function formatResources(round: RoundOutcome) {
  return `Food ${round.effectiveResources.food}; water ${round.effectiveResources.water}; space ${round.effectiveResources.space}`;
}

function formatIdentifier(value: string | null) {
  return value?.replaceAll("-", " ") ?? "Not selected";
}

function formatPredictionAndActual(round: RoundOutcome | undefined) {
  if (!round) return "-";
  const actual = formatIdentifier(
    classifyPopulationChange(round.deerBefore, round.deerAfter),
  );
  return round.decision
    ? `${formatIdentifier(round.decision.prediction)}; ${actual}`
    : actual;
}

function formatSignedChange(change: number) {
  return `${change >= 0 ? "+" : ""}${change}`;
}

function summarizeDimensions(
  dimensions: ReturnType<typeof calculateResilience>["dimensions"],
) {
  const counts = dimensions.reduce(
    (summary, dimension) => ({
      ...summary,
      [dimension.status]: summary[dimension.status] + 1,
    }),
    { strong: 0, developing: 0, "needs-attention": 0 },
  );
  return `${counts.strong} Strong, ${counts.developing} Developing, ${counts["needs-attention"]} Needs attention`;
}
