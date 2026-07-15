import type { MissionState } from "../app/missionState";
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
    `Explanation: ${result.cer.explanation}`,
    "",
    "This report contains no student name, login, score, or transmitted data.",
  ];
  return lines.join("\n");
}
