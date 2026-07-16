import type { MissionState } from "./missionState";
import {
  createEventOrder,
  createSeedDescriptor,
} from "../simulation/seededEvents";
import type { AnonymousResult } from "../learning/resultSchema";

export const MISSION_STORAGE_KEY = "habitat-balance:mission:v2";
export const RESULT_STORAGE_KEY = "habitat-balance:result:v2";

interface PersistedMissionEnvelope {
  storageSchemaVersion: 1;
  savedAt: string;
  missionState: MissionState;
}

export interface LoadMissionResult {
  state: MissionState | null;
  notice: string | null;
}

export function loadMission(): LoadMissionResult {
  try {
    const raw = localStorage.getItem(MISSION_STORAGE_KEY);
    if (!raw) return { state: null, notice: null };
    const envelope = migrateMissionEnvelope(JSON.parse(raw));
    if (!envelope) {
      localStorage.removeItem(MISSION_STORAGE_KEY);
      return {
        state: null,
        notice:
          "An older or damaged saved mission could not be restored. A fresh mission is ready.",
      };
    }
    return { state: envelope.missionState, notice: null };
  } catch {
    localStorage.removeItem(MISSION_STORAGE_KEY);
    return {
      state: null,
      notice: "Saved progress could not be read. A fresh mission is ready.",
    };
  }
}

export function loadCompletedResult(): AnonymousResult | null {
  try {
    const raw = localStorage.getItem(RESULT_STORAGE_KEY);
    if (!raw) return null;
    const result = JSON.parse(raw) as AnonymousResult;
    if (!isValidCompletedResult(result)) {
      localStorage.removeItem(RESULT_STORAGE_KEY);
      return null;
    }
    return result;
  } catch {
    localStorage.removeItem(RESULT_STORAGE_KEY);
    return null;
  }
}

export function saveMission(state: MissionState): string | null {
  try {
    const envelope: PersistedMissionEnvelope = {
      storageSchemaVersion: 1,
      savedAt: new Date().toISOString(),
      missionState: state,
    };
    localStorage.setItem(MISSION_STORAGE_KEY, JSON.stringify(envelope));
    return null;
  } catch {
    return "Progress may not survive a refresh because this browser blocked local storage.";
  }
}

export function shouldPersistMission(state: MissionState): boolean {
  const isPristineBriefing =
    state.phase === "briefing" &&
    state.classCodeInput === "" &&
    state.seed === null &&
    state.eventOrder.length === 0 &&
    state.ecosystem.round === 0 &&
    state.outcomes.length === 0 &&
    state.baselinePrediction === null;
  return !isPristineBriefing;
}

export function clearMission() {
  localStorage.removeItem(MISSION_STORAGE_KEY);
}

export function saveCompletedResult(result: AnonymousResult): string | null {
  try {
    localStorage.setItem(RESULT_STORAGE_KEY, JSON.stringify(result));
    return null;
  } catch {
    return "The completed report could not be kept on this device.";
  }
}

export function clearCompletedResult() {
  localStorage.removeItem(RESULT_STORAGE_KEY);
}

function migrateMissionEnvelope(
  value: unknown,
): PersistedMissionEnvelope | null {
  if (!value || typeof value !== "object") return null;
  const version = (value as { storageSchemaVersion?: unknown })
    .storageSchemaVersion;
  switch (version) {
    case 1:
      return isValidEnvelope(value as PersistedMissionEnvelope)
        ? (value as PersistedMissionEnvelope)
        : null;
    default:
      return null;
  }
}

function isValidEnvelope(value: PersistedMissionEnvelope): boolean {
  const state = value?.missionState;
  const phases = ["briefing", "baseline", "stewardship", "mini-cer", "results"];
  const steps = ["choose", "committed", "revealed", "resolved"];
  if (
    value?.storageSchemaVersion !== 1 ||
    typeof value.savedAt !== "string" ||
    state?.schemaVersion !== "2.0.0" ||
    state?.simulationVersion !== "2.0.0" ||
    !phases.includes(state.phase) ||
    !steps.includes(state.stewardshipStep) ||
    !isEcosystemState(state.ecosystem) ||
    !Array.isArray(state.eventOrder) ||
    !Array.isArray(state.outcomes) ||
    !isRecord(state.cer) ||
    typeof state.cer.explanation !== "string" ||
    !Array.isArray(state.cer.processes) ||
    state.outcomes.length !== state.ecosystem.round ||
    state.outcomes.some((outcome, index) => !isRoundOutcome(outcome, index + 1))
  )
    return false;

  if (state.phase === "briefing") {
    if (
      state.seed !== null ||
      state.eventOrder.length !== 0 ||
      state.ecosystem.round !== 0
    )
      return false;
  } else if (!state.seed || state.eventOrder.length !== 6) {
    return false;
  }
  if (state.phase === "baseline" && state.ecosystem.round > 1) return false;
  if (state.phase === "stewardship" && state.ecosystem.round < 2) return false;
  if (
    ["mini-cer", "results"].includes(state.phase) &&
    state.ecosystem.round !== 8
  )
    return false;
  if (state.phase === "results" && typeof state.completedAt !== "string")
    return false;
  if (state.phase !== "results" && state.completedAt !== null) return false;

  if (state.seed) {
    const expected = createSeedDescriptor(state.seed.classCode);
    if (expected.seed !== state.seed.seed) return false;
    if (
      JSON.stringify(createEventOrder(expected.seed)) !==
      JSON.stringify(state.eventOrder)
    )
      return false;
  }
  const serialized = JSON.stringify(state).toLowerCase();
  return !["studentname", "email", "classperiod", "analyticsid"].some((key) =>
    serialized.includes(key),
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasFiniteNumbers(value: unknown, keys: readonly string[]): boolean {
  return isRecord(value) && keys.every((key) => Number.isFinite(value[key]));
}

function isEcosystemState(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    Number.isInteger(value.round) &&
    Number(value.round) >= 0 &&
    Number(value.round) <= 8 &&
    Number.isInteger(value.deerPopulation) &&
    Number(value.deerPopulation) >= 0 &&
    hasFiniteNumbers(value.baseResources, ["food", "water", "space"]) &&
    hasFiniteNumbers(value.modifiers, ["food", "water", "space"])
  );
}

function isRoundOutcome(value: unknown, expectedRound: number): boolean {
  if (!isRecord(value) || value.round !== expectedRound) return false;
  const resourceKeys = ["food", "water", "space"];
  const demographicKeys = [
    "births",
    "naturalDeaths",
    "densityDeaths",
    "eventDeaths",
    "immigration",
    "emigration",
  ];
  const validFactors =
    Array.isArray(value.limitingFactors) &&
    value.limitingFactors.length > 0 &&
    value.limitingFactors.every((factor) =>
      resourceKeys.includes(String(factor)),
    );
  const actionIds = ["restore-food", "protect-water", "restore-space"];
  const predictions = ["increase", "decrease", "remain-stable"];
  const eventIds = [
    "drought",
    "severe-storm",
    "good-growing-season",
    "disease",
    "immigration",
    "emigration",
  ];
  const baselineContract =
    expectedRound <= 2
      ? value.decision === null && value.eventId === null
      : isRecord(value.decision) &&
        value.decision.round === expectedRound &&
        actionIds.includes(String(value.decision.actionId)) &&
        predictions.includes(String(value.decision.prediction)) &&
        eventIds.includes(String(value.eventId));
  return (
    baselineContract &&
    isEcosystemState(value.stateBefore) &&
    isEcosystemState(value.stateAfter) &&
    hasFiniteNumbers(value.effectiveResources, resourceKeys) &&
    hasFiniteNumbers(value.demographics, demographicKeys) &&
    Number.isFinite(value.carryingCapacity) &&
    Number.isFinite(value.deerBefore) &&
    Number.isFinite(value.deerAfter) &&
    validFactors
  );
}

function isValidCompletedResult(value: unknown): value is AnonymousResult {
  if (!isRecord(value)) return false;
  const resilience = value.resilience;
  const dimensions = isRecord(resilience) ? resilience.dimensions : null;
  const cer = value.cer;
  return (
    value.schemaVersion === "2.0.0" &&
    value.simulationVersion === "2.0.0" &&
    value.scenarioId === "deer-habitat-stewardship-v2" &&
    typeof value.runId === "string" &&
    typeof value.classCode === "string" &&
    typeof value.startedAt === "string" &&
    typeof value.completedAt === "string" &&
    Array.isArray(value.rounds) &&
    value.rounds.length === 8 &&
    value.rounds.every((round, index) => isRoundOutcome(round, index + 1)) &&
    isRecord(cer) &&
    typeof cer.explanation === "string" &&
    Array.isArray(cer.processes) &&
    isRecord(resilience) &&
    ["resilient", "recovering", "needs-another-strategy"].includes(
      String(resilience.overall),
    ) &&
    Array.isArray(dimensions) &&
    dimensions.length === 4 &&
    dimensions.every(
      (dimension) =>
        isRecord(dimension) &&
        typeof dimension.title === "string" &&
        typeof dimension.detail === "string" &&
        ["strong", "developing", "needs-attention"].includes(
          String(dimension.status),
        ),
    )
  );
}
