import type { MissionState } from "../app/missionState";
import {
  calculateActionImpact,
  classifyPopulationChange,
} from "../simulation/carryingCapacityModel";
import { HABITAT_EVENTS, STEWARDSHIP_ACTIONS } from "../simulation/catalogs";
import type { ResourceCapacities } from "../simulation/types";
import { CLAIM_LABELS } from "./miniCer";
import type { ResilienceSummary } from "./resilience";

export const SESSION_RESULT_SCHEMA_VERSION = "2.0.0";
export const SIMULATION_VERSION = "2.0.0";
export const SCENARIO_ID = "deer-habitat-stewardship-v2";

export interface AnonymousResult {
  schemaVersion: typeof SESSION_RESULT_SCHEMA_VERSION;
  simulationVersion: typeof SIMULATION_VERSION;
  scenarioId: typeof SCENARIO_ID;
  runId: string;
  classCode: string;
  startedAt: string;
  completedAt: string;
  rounds: MissionState["outcomes"];
  cer: MissionState["cer"];
  resilience: ResilienceSummary;
}

export function createAnonymousResult(
  state: MissionState,
  resilience: ResilienceSummary,
): AnonymousResult {
  if (!state.seed || !state.completedAt) {
    throw new RangeError("Only a completed mission can create a result.");
  }
  return {
    schemaVersion: SESSION_RESULT_SCHEMA_VERSION,
    simulationVersion: SIMULATION_VERSION,
    scenarioId: SCENARIO_ID,
    runId: state.runId,
    classCode: state.seed.classCode,
    startedAt: state.startedAt,
    completedAt: state.completedAt,
    rounds: structuredClone(state.outcomes),
    cer: structuredClone(state.cer),
    resilience: structuredClone(resilience),
  };
}

export function formatAnonymousReport(result: AnonymousResult): string {
  const final = result.rounds.at(-1);
  const baselineEvidence = getEvidencePoint(result, result.cer.baselineRound);
  const stewardshipEvidence = getEvidencePoint(
    result,
    result.cer.stewardshipRound,
  );
  const lines = [
    "Habitat Balance Lab — anonymous stewardship report",
    `Class code: ${result.classCode}`,
    `Model version: ${result.simulationVersion}`,
    `Final population: ${final?.deerAfter ?? 30} deer`,
    `Final carrying capacity: ${final?.carryingCapacity ?? 30}`,
    `Resilience profile: ${result.resilience.overall.replaceAll("-", " ")}`,
    "",
    ...result.resilience.dimensions.map(
      (item) =>
        `${item.title}: ${item.status.replace("-", " ")} — ${item.detail}`,
    ),
    "",
    "Mini-CER",
    `Claim: ${result.cer.claimId ? CLAIM_LABELS[result.cer.claimId] : "Not selected"}`,
    `Baseline evidence: ${formatEvidencePoint(baselineEvidence)}`,
    `Stewardship evidence: ${formatEvidencePoint(stewardshipEvidence)}`,
    `Causal driver: ${formatIdentifier(result.cer.driver)}`,
    `K direction: ${formatIdentifier(result.cer.capacityDirection)}`,
    `Demographic processes: ${result.cer.processes.length ? result.cer.processes.join(", ") : "None selected"}`,
    `Population direction: ${formatIdentifier(result.cer.populationDirection)}`,
    `Explanation: ${result.cer.explanation}`,
    "",
    "Round timeline",
    ...result.rounds.map(formatRoundTimeline),
    "",
    "This report contains no student name, login, score, or transmitted data.",
  ];
  return lines.join("\n");
}

function getEvidencePoint(result: AnonymousResult, round: number | null) {
  if (round === 0) return { round: 0, deer: 30, capacity: 30 };
  const outcome = result.rounds.find((item) => item.round === round);
  return outcome
    ? {
        round: outcome.round,
        deer: outcome.deerAfter,
        capacity: outcome.carryingCapacity,
      }
    : null;
}

function formatEvidencePoint(
  point: { round: number; deer: number; capacity: number } | null,
) {
  return point
    ? `round ${point.round} — N ${point.deer}, K ${point.capacity}`
    : "Not selected";
}

function formatIdentifier(value: string | null) {
  return value?.replaceAll("-", " ") ?? "Not selected";
}

function formatResources(resources: ResourceCapacities) {
  return `food ${resources.food}, water ${resources.water}, space ${resources.space}`;
}

function formatRoundTimeline(round: AnonymousResult["rounds"][number]) {
  const action = round.decision
    ? STEWARDSHIP_ACTIONS[round.decision.actionId].title
    : "Baseline";
  const prediction = round.decision
    ? formatIdentifier(round.decision.prediction)
    : "none";
  const event = round.eventId ? HABITAT_EVENTS[round.eventId].title : "None";
  const actual = formatIdentifier(
    classifyPopulationChange(round.deerBefore, round.deerAfter),
  );
  const impact = calculateActionImpact(round);
  const actionK = impact
    ? `${impact.carryingCapacityWithoutAction}→${impact.carryingCapacityWithAction} (${impact.carryingCapacityDelta >= 0 ? "+" : ""}${impact.carryingCapacityDelta})`
    : "n/a";
  const demographics = round.demographics;
  return [
    `R${round.round}:`,
    `action ${action};`,
    `prediction ${prediction};`,
    `event ${event};`,
    `resources ${formatResources(round.effectiveResources)};`,
    `K ${round.carryingCapacity};`,
    `N ${round.deerBefore}→${round.deerAfter} (${actual});`,
    `action K impact ${actionK};`,
    `births +${demographics.births}, natural deaths −${demographics.naturalDeaths}, crowding deaths −${demographics.densityDeaths}, event deaths −${demographics.eventDeaths}, immigration +${demographics.immigration}, emigration −${demographics.emigration}`,
  ].join(" ");
}
