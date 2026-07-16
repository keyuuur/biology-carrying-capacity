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
          Mission complete · class code {state.seed?.classCode}
        </p>
        <h1 tabIndex={-1}>{OVERALL_LABELS[resilience.overall]}</h1>
        <p>
          Your four-part profile describes balance, habitat foundation, shock
          recovery, and evidence use. It is not a score or ranking.
        </p>
        <div className="result-stat-row">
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

      <section className="results-grid">
        <PopulationGraph
          points={buildGraphPoints(state.outcomes)}
          title="Completed N and K graph"
        />
        <article className="report-card">
          <p className="eyebrow">Your mini-CER</p>
          <h2>
            {state.cer.claimId ? CLAIM_LABELS[state.cer.claimId] : "Claim"}
          </h2>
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
              <dd>{state.cer.driver?.replaceAll("-", " ")}</dd>
            </div>
            <div>
              <dt>Capacity</dt>
              <dd>{state.cer.capacityDirection?.replaceAll("-", " ")}</dd>
            </div>
            <div>
              <dt>Processes</dt>
              <dd>{state.cer.processes.join(", ")}</dd>
            </div>
            <div>
              <dt>Population response</dt>
              <dd>{state.cer.populationDirection?.replaceAll("-", " ")}</dd>
            </div>
          </dl>
          <p className="micro-note">
            The app checked completion and structured consistency only. It did
            not grade your prose scientifically.
          </p>
        </article>
      </section>

      <section className="timeline panel">
        <div>
          <p className="eyebrow">Round-by-round evidence</p>
          <h2>Stewardship and demographic timeline</h2>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Round</th>
                <th>Action</th>
                <th>Prediction / actual</th>
                <th>Event</th>
                <th>Effective resources</th>
                <th>Action effect on K</th>
                <th>K</th>
                <th>Births</th>
                <th>Deaths</th>
                <th>Immigration</th>
                <th>Emigration</th>
                <th>N after</th>
              </tr>
            </thead>
            <tbody>
              {state.outcomes.map((round) => (
                <tr key={round.round}>
                  <td>{round.round}</td>
                  <td>
                    {round.decision
                      ? STEWARDSHIP_ACTIONS[round.decision.actionId].title
                      : "Baseline"}
                  </td>
                  <td>
                    {round.decision
                      ? `${round.decision.prediction.replaceAll("-", " ")} / ${classifyPopulationChange(round.deerBefore, round.deerAfter).replaceAll("-", " ")}`
                      : "No prediction / remain stable"}
                  </td>
                  <td>
                    {round.eventId
                      ? HABITAT_EVENTS[round.eventId].title
                      : "None"}
                  </td>
                  <td>
                    F {round.effectiveResources.food} · W{" "}
                    {round.effectiveResources.water} · S{" "}
                    {round.effectiveResources.space}
                  </td>
                  <td>{formatActionKImpact(round)}</td>
                  <td>{round.carryingCapacity}</td>
                  <td>{round.demographics.births}</td>
                  <td>
                    {round.demographics.naturalDeaths +
                      round.demographics.densityDeaths +
                      round.demographics.eventDeaths}
                  </td>
                  <td>{round.demographics.immigration}</td>
                  <td>{round.demographics.emigration}</td>
                  <td>{round.deerAfter}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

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

      <div className="results-actions">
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
            <span>This removes this device’s saved mission and report.</span>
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
  const changedActions = current.rounds
    .filter((round) => round.round >= 3)
    .filter((round, index) => {
      const prior = previous.rounds.filter((item) => item.round >= 3)[index];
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
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Round</th>
              <th>Previous / current action</th>
              <th>Previous / current prediction</th>
              <th>Actual direction</th>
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
                    {prior?.decision?.prediction.replaceAll("-", " ") ?? "—"} /{" "}
                    {round.decision?.prediction.replaceAll("-", " ") ?? "—"}
                  </td>
                  <td>
                    {prior
                      ? classifyPopulationChange(
                          prior.deerBefore,
                          prior.deerAfter,
                        ).replaceAll("-", " ")
                      : "—"}{" "}
                    /{" "}
                    {classifyPopulationChange(
                      round.deerBefore,
                      round.deerAfter,
                    ).replaceAll("-", " ")}
                  </td>
                  <td>
                    {prior ? formatActionKImpact(prior) : "—"} /{" "}
                    {formatActionKImpact(round)}
                  </td>
                  <td>
                    {prior?.carryingCapacity ?? "—"} / {round.carryingCapacity}
                  </td>
                  <td>
                    {prior?.deerAfter ?? "—"} / {round.deerAfter}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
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

function formatAction(round: AnonymousResult["rounds"][number] | undefined) {
  return round?.decision
    ? STEWARDSHIP_ACTIONS[round.decision.actionId].title
    : "—";
}

function formatActionKImpact(round: AnonymousResult["rounds"][number]) {
  const impact = calculateActionImpact(round);
  return impact
    ? `${impact.carryingCapacityWithoutAction} → ${impact.carryingCapacityWithAction} (${impact.carryingCapacityDelta >= 0 ? "+" : ""}${impact.carryingCapacityDelta})`
    : "None";
}
