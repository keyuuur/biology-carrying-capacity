import type { AnonymousResult } from "../learning/resultSchema";
import { validateMiniCer, type MiniCerDraft } from "../learning/miniCer";
import { STEWARDSHIP_ACTIONS } from "../simulation/catalogs";
import {
  createEcosystemState,
  resolveRound,
} from "../simulation/carryingCapacityModel";
import {
  createEventOrder,
  createSeedDescriptor,
} from "../simulation/seededEvents";
import type {
  EcosystemState,
  EventId,
  PopulationPrediction,
  ResourceKey,
  RoundOutcome,
  StewardshipActionId,
  StewardshipDecision,
} from "../simulation/types";
import type {
  BaselineStep,
  DecisionDraft,
  MissionState,
  StewardshipStep,
} from "./missionState";

export const MISSION_STORAGE_KEY = "habitat-balance:mission:v2";
export const RESULT_STORAGE_KEY = "habitat-balance:result:v2";

interface PersistedMissionEnvelope {
  storageSchemaVersion: 2;
  savedAt: string;
  missionState: MissionState;
}

interface LegacyMissionEnvelope {
  storageSchemaVersion: 1;
  savedAt: string;
  missionState: Record<string, unknown>;
}

export interface LoadMissionResult {
  state: MissionState | null;
  notice: string | null;
}

export interface LoadCompletedResult {
  result: AnonymousResult | null;
  notice: string | null;
}

export function mergeStorageNotices(
  ...notices: readonly (string | null | undefined)[]
): string | null {
  const unique = [...new Set(notices.filter((notice): notice is string => Boolean(notice)))];
  return unique.length ? unique.join(" ") : null;
}

function storageUnavailableNotice(operation: "read" | "save" | "clear") {
  if (operation === "read")
    return "Saved progress could not be read because this browser blocked local storage. You can still play, but refresh recovery may be unavailable.";
  if (operation === "save")
    return "Progress may not survive a refresh because this browser blocked local storage.";
  return "This browser blocked local cleanup. Saved app data may still remain on this device.";
}

function safeGetItem(key: string): { value: string | null; notice: string | null } {
  try {
    return { value: globalThis.localStorage.getItem(key), notice: null };
  } catch {
    return { value: null, notice: storageUnavailableNotice("read") };
  }
}

function safeSetItem(key: string, value: string): string | null {
  try {
    globalThis.localStorage.setItem(key, value);
    return null;
  } catch {
    return storageUnavailableNotice("save");
  }
}

function safeRemoveItem(key: string): string | null {
  try {
    globalThis.localStorage.removeItem(key);
    return null;
  } catch {
    return storageUnavailableNotice("clear");
  }
}

export function loadMission(): LoadMissionResult {
  const read = safeGetItem(MISSION_STORAGE_KEY);
  if (read.notice || !read.value) return { state: null, notice: read.notice };
  try {
    const envelope = migrateMissionEnvelope(JSON.parse(read.value));
    if (!envelope) {
      return {
        state: null,
        notice: mergeStorageNotices(
          "An older or damaged saved mission could not be restored. A fresh mission is ready.",
          safeRemoveItem(MISSION_STORAGE_KEY),
        ),
      };
    }
    return { state: envelope.missionState, notice: null };
  } catch {
    return {
      state: null,
      notice: mergeStorageNotices(
        "Saved progress was damaged and could not be restored. A fresh mission is ready.",
        safeRemoveItem(MISSION_STORAGE_KEY),
      ),
    };
  }
}

export function loadCompletedResult(): LoadCompletedResult {
  const read = safeGetItem(RESULT_STORAGE_KEY);
  if (read.notice || !read.value)
    return { result: null, notice: read.notice };
  try {
    const result = JSON.parse(read.value) as unknown;
    if (!isValidCompletedResult(result)) {
      return {
        result: null,
        notice: mergeStorageNotices(
          "A damaged saved report was removed from this device.",
          safeRemoveItem(RESULT_STORAGE_KEY),
        ),
      };
    }
    return { result, notice: null };
  } catch {
    return {
      result: null,
      notice: mergeStorageNotices(
        "A damaged saved report was removed from this device.",
        safeRemoveItem(RESULT_STORAGE_KEY),
      ),
    };
  }
}

export function saveMission(state: MissionState): string | null {
  const envelope: PersistedMissionEnvelope = {
    storageSchemaVersion: 2,
    savedAt: new Date().toISOString(),
    missionState: state,
  };
  try {
    return safeSetItem(MISSION_STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    return storageUnavailableNotice("save");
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

export function clearMission(): string | null {
  return safeRemoveItem(MISSION_STORAGE_KEY);
}

export function saveCompletedResult(result: AnonymousResult): string | null {
  try {
    return safeSetItem(RESULT_STORAGE_KEY, JSON.stringify(result));
  } catch {
    return "The completed report could not be kept on this device.";
  }
}

export function clearCompletedResult(): string | null {
  return safeRemoveItem(RESULT_STORAGE_KEY);
}

function migrateMissionEnvelope(value: unknown): PersistedMissionEnvelope | null {
  if (!isRecord(value)) return null;
  if (value.storageSchemaVersion === 2) {
    return isValidEnvelope(value) ? (value as unknown as PersistedMissionEnvelope) : null;
  }
  if (value.storageSchemaVersion !== 1 || typeof value.savedAt !== "string")
    return null;
  const legacy = value as unknown as LegacyMissionEnvelope;
  if (!isRecord(legacy.missionState) || legacy.missionState.schemaVersion !== "2.0.0")
    return null;
  const round = isRecord(legacy.missionState.ecosystem)
    ? Number(legacy.missionState.ecosystem.round)
    : -1;
  const phase = legacy.missionState.phase;
  const baselineStep: BaselineStep =
    phase === "baseline" && round === 1 ? "review" : "ready";
  const migrated = {
    ...legacy.missionState,
    schemaVersion: "2.1.0",
    baselineStep,
    cerCheckAttempts: phase === "results" ? 2 : 0,
  } as unknown as MissionState;
  const envelope: PersistedMissionEnvelope = {
    storageSchemaVersion: 2,
    savedAt: legacy.savedAt,
    missionState: migrated,
  };
  return isValidEnvelope(envelope) ? envelope : null;
}

function isValidEnvelope(value: unknown): boolean {
  if (!isRecord(value) || value.storageSchemaVersion !== 2)
    return false;
  if (typeof value.savedAt !== "string" || !isRecord(value.missionState))
    return false;
  return isValidMissionState(value.missionState);
}

function isValidMissionState(value: Record<string, unknown>): boolean {
  const state = value as unknown as MissionState;
  const phases = ["briefing", "baseline", "stewardship", "mini-cer", "results"];
  const steps: StewardshipStep[] = ["choose", "committed", "revealed", "resolved"];
  const baselineSteps: BaselineStep[] = ["ready", "review"];
  if (
    state.schemaVersion !== "2.1.0" ||
    state.simulationVersion !== "2.0.0" ||
    typeof state.runId !== "string" ||
    typeof state.startedAt !== "string" ||
    typeof state.classCodeInput !== "string" ||
    !phases.includes(state.phase) ||
    !steps.includes(state.stewardshipStep) ||
    !baselineSteps.includes(state.baselineStep) ||
    ![0, 1, 2].includes(state.cerCheckAttempts) ||
    !isPredictionOrNull(state.baselinePrediction) ||
    !isEcosystemState(state.ecosystem) ||
    !Array.isArray(state.eventOrder) ||
    !Array.isArray(state.outcomes) ||
    !isDecisionDraft(state.decisionDraft) ||
    !isDecisionOrNull(state.committedDecision) ||
    !isEventOrNull(state.revealedEvent) ||
    !isMiniCerDraft(state.cer, state.outcomes.length)
  )
    return false;

  if (state.outcomes.length !== state.ecosystem.round) return false;
  if (!hasValidSeedAndEvents(state)) return false;
  if (!hasValidOutcomeChain(state)) return false;
  if (!hasCoherentPartialStep(state)) return false;
  if (state.phase === "results") {
    const validation = validateMiniCer(state.cer, state.outcomes);
    if (
      typeof state.completedAt !== "string" ||
      !validation.complete ||
      state.cerCheckAttempts < 1
    )
      return false;
  } else if (state.completedAt !== null) return false;

  const serialized = JSON.stringify(state).toLowerCase();
  return !["studentname", "email", "classperiod", "analyticsid"].some((key) =>
    serialized.includes(key),
  );
}

function hasValidSeedAndEvents(state: MissionState): boolean {
  if (state.phase === "briefing") {
    return (
      state.seed === null &&
      state.eventOrder.length === 0 &&
      deepEqual(state.ecosystem, createEcosystemState())
    );
  }
  if (!state.seed || state.eventOrder.length !== 6 || !state.baselinePrediction)
    return false;
  try {
    const expected = createSeedDescriptor(state.seed.classCode);
    return (
      deepEqual(expected, state.seed) &&
      state.classCodeInput === expected.classCode &&
      deepEqual(createEventOrder(expected.seed), state.eventOrder)
    );
  } catch {
    return false;
  }
}

function hasValidOutcomeChain(state: MissionState): boolean {
  let expectedState = createEcosystemState();
  try {
    for (let index = 0; index < state.outcomes.length; index += 1) {
      const stored = state.outcomes[index];
      if (!isRoundOutcomeShape(stored, index + 1)) return false;
      const event = index < 2 ? null : state.eventOrder[index - 2];
      if (stored.eventId !== event) return false;
      const expected = resolveRound(expectedState, stored.decision, event);
      if (!deepEqual(expected, stored)) return false;
      expectedState = expected.stateAfter;
    }
  } catch {
    return false;
  }
  return deepEqual(expectedState, state.ecosystem);
}

function hasCoherentPartialStep(state: MissionState): boolean {
  const emptyDraft =
    state.decisionDraft.actionId === null &&
    state.decisionDraft.prediction === null;
  if (state.phase === "briefing") {
    return (
      state.baselineStep === "ready" &&
      state.stewardshipStep === "choose" &&
      state.committedDecision === null &&
      state.revealedEvent === null &&
      emptyDraft
    );
  }
  if (state.phase === "baseline") {
    const validBaselinePosition =
      (state.ecosystem.round === 0 && state.baselineStep === "ready") ||
      ([1, 2].includes(state.ecosystem.round) && state.baselineStep === "review");
    return (
      validBaselinePosition &&
      state.stewardshipStep === "choose" &&
      state.committedDecision === null &&
      state.revealedEvent === null &&
      emptyDraft
    );
  }
  if (state.phase === "stewardship") {
    if (
      state.baselineStep !== "ready" ||
      state.ecosystem.round < 2 ||
      state.ecosystem.round > 8
    )
      return false;
    if (state.stewardshipStep === "choose") {
      return (
        state.ecosystem.round < 8 &&
        state.committedDecision === null &&
        state.revealedEvent === null &&
        isLegalDraftAction(state)
      );
    }
    if (state.stewardshipStep === "committed" || state.stewardshipStep === "revealed") {
      if (
        state.ecosystem.round >= 8 ||
        !state.committedDecision ||
        state.committedDecision.round !== state.ecosystem.round + 1 ||
        state.decisionDraft.actionId !== state.committedDecision.actionId ||
        state.decisionDraft.prediction !== state.committedDecision.prediction ||
        !isLegalAction(state.ecosystem, state.committedDecision.actionId)
      )
        return false;
      const expectedEvent = state.eventOrder[state.ecosystem.round - 2];
      return state.stewardshipStep === "committed"
        ? state.revealedEvent === null
        : state.revealedEvent === expectedEvent;
    }
    return hasResolvedStep(state);
  }
  return (
    state.ecosystem.round === 8 &&
    state.baselineStep === "ready" &&
    state.stewardshipStep === "resolved" &&
    hasResolvedStep(state)
  );
}

function hasResolvedStep(state: MissionState): boolean {
  const last = state.outcomes.at(-1);
  return Boolean(
    last &&
      last.round >= 3 &&
      state.committedDecision &&
      deepEqual(state.committedDecision, last.decision) &&
      state.decisionDraft.actionId === state.committedDecision.actionId &&
      state.decisionDraft.prediction === state.committedDecision.prediction &&
      state.revealedEvent === last.eventId,
  );
}

function isLegalDraftAction(state: MissionState): boolean {
  return (
    state.decisionDraft.actionId === null ||
    isLegalAction(state.ecosystem, state.decisionDraft.actionId)
  );
}

function isLegalAction(state: EcosystemState, actionId: StewardshipActionId): boolean {
  const resource = STEWARDSHIP_ACTIONS[actionId].resource;
  return state.baseResources[resource] < 50;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isIntegerInRange(value: unknown, minimum: number, maximum: number) {
  return Number.isInteger(value) && Number(value) >= minimum && Number(value) <= maximum;
}

function hasIntegerNumbers(value: unknown, keys: readonly string[]): boolean {
  return isRecord(value) && keys.every((key) => Number.isInteger(value[key]));
}

function isEcosystemState(value: unknown): value is EcosystemState {
  if (!isRecord(value)) return false;
  const resources = value.baseResources;
  const modifiers = value.modifiers;
  const keys: ResourceKey[] = ["food", "water", "space"];
  return (
    isIntegerInRange(value.round, 0, 8) &&
    Number.isInteger(value.deerPopulation) &&
    Number(value.deerPopulation) >= 0 &&
    hasIntegerNumbers(resources, keys) &&
    hasIntegerNumbers(modifiers, keys) &&
    keys.every(
      (key) =>
        Number((resources as Record<string, unknown>)[key]) >= 10 &&
        Number((resources as Record<string, unknown>)[key]) <= 50 &&
        Number((resources as Record<string, unknown>)[key]) % 5 === 0 &&
        Number((modifiers as Record<string, unknown>)[key]) >= -20 &&
        Number((modifiers as Record<string, unknown>)[key]) <= 20 &&
        Number((modifiers as Record<string, unknown>)[key]) % 5 === 0,
    )
  );
}

const ACTION_IDS: StewardshipActionId[] = [
  "restore-food",
  "protect-water",
  "restore-space",
];
const EVENT_IDS: EventId[] = [
  "drought",
  "severe-storm",
  "good-growing-season",
  "disease",
  "immigration",
  "emigration",
];
const PREDICTIONS: PopulationPrediction[] = [
  "increase",
  "decrease",
  "remain-stable",
];

function isPredictionOrNull(value: unknown): value is PopulationPrediction | null {
  return value === null || PREDICTIONS.includes(value as PopulationPrediction);
}

function isEventOrNull(value: unknown): value is EventId | null {
  return value === null || EVENT_IDS.includes(value as EventId);
}

function isDecisionOrNull(value: unknown): value is StewardshipDecision | null {
  return value === null || isDecision(value);
}

function isDecision(value: unknown): value is StewardshipDecision {
  return (
    isRecord(value) &&
    isIntegerInRange(value.round, 3, 8) &&
    ACTION_IDS.includes(value.actionId as StewardshipActionId) &&
    PREDICTIONS.includes(value.prediction as PopulationPrediction)
  );
}

function isDecisionDraft(value: unknown): value is DecisionDraft {
  return (
    isRecord(value) &&
    (value.actionId === null || ACTION_IDS.includes(value.actionId as StewardshipActionId)) &&
    isPredictionOrNull(value.prediction)
  );
}

function isRoundOutcomeShape(value: unknown, expectedRound: number): value is RoundOutcome {
  if (!isRecord(value) || value.round !== expectedRound) return false;
  const resourceKeys: ResourceKey[] = ["food", "water", "space"];
  const demographics = value.demographics;
  const effectiveResources = value.effectiveResources;
  const validFactors =
    Array.isArray(value.limitingFactors) &&
    value.limitingFactors.length > 0 &&
    value.limitingFactors.every((factor) => resourceKeys.includes(factor as ResourceKey));
  return (
    isEcosystemState(value.stateBefore) &&
    isEcosystemState(value.stateAfter) &&
    isRecord(effectiveResources) &&
    resourceKeys.every((key) => isIntegerInRange(effectiveResources[key], 10, 50)) &&
    isRecord(demographics) &&
    ["births", "naturalDeaths", "densityDeaths", "eventDeaths", "immigration", "emigration"].every(
      (key) => Number.isInteger(demographics[key]) && Number(demographics[key]) >= 0,
    ) &&
    Number.isInteger(value.carryingCapacity) &&
    Number.isInteger(value.deerBefore) &&
    Number.isInteger(value.deerAfter) &&
    validFactors &&
    (expectedRound <= 2 ? value.decision === null : isDecision(value.decision)) &&
    isEventOrNull(value.eventId)
  );
}

function isMiniCerDraft(value: unknown, outcomeCount: number): value is MiniCerDraft {
  if (!isRecord(value)) return false;
  const claims = ["capacity-changed", "overshoot", "population-responded"];
  const drivers = [...EVENT_IDS, "food", "water", "space"];
  const capacityDirections = ["increased", "decreased", "stayed-similar"];
  const processes = ["births", "deaths", "immigration", "emigration"];
  const selectedProcesses = value.processes;
  const baselineValid =
    value.baselineRound === null ||
    (isIntegerInRange(value.baselineRound, 0, 2) && Number(value.baselineRound) <= outcomeCount);
  const stewardshipValid =
    value.stewardshipRound === null ||
    (isIntegerInRange(value.stewardshipRound, 3, 8) && Number(value.stewardshipRound) <= outcomeCount);
  return (
    (value.claimId === null || claims.includes(String(value.claimId))) &&
    baselineValid &&
    stewardshipValid &&
    (value.driver === null || drivers.includes(String(value.driver))) &&
    (value.capacityDirection === null || capacityDirections.includes(String(value.capacityDirection))) &&
    Array.isArray(selectedProcesses) &&
    new Set(selectedProcesses).size === selectedProcesses.length &&
    selectedProcesses.every((process) => processes.includes(String(process))) &&
    (value.populationDirection === null || PREDICTIONS.includes(value.populationDirection as PopulationPrediction)) &&
    typeof value.explanation === "string"
  );
}

function deepEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((item, index) => deepEqual(item, right[index]))
    );
  }
  if (!isRecord(left) || !isRecord(right)) return false;
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  return (
    deepEqual(leftKeys, rightKeys) &&
    leftKeys.every((key) => deepEqual(left[key], right[key]))
  );
}

function isValidCompletedResult(value: unknown): value is AnonymousResult {
  if (!isRecord(value)) return false;
  const resilience = value.resilience;
  const dimensions = isRecord(resilience) ? resilience.dimensions : null;
  const rounds = value.rounds;
  if (
    value.schemaVersion !== "2.0.0" ||
    value.simulationVersion !== "2.0.0" ||
    value.scenarioId !== "deer-habitat-stewardship-v2" ||
    typeof value.runId !== "string" ||
    typeof value.classCode !== "string" ||
    typeof value.startedAt !== "string" ||
    typeof value.completedAt !== "string" ||
    !Array.isArray(rounds) ||
    rounds.length !== 8 ||
    !isMiniCerDraft(value.cer, 8) ||
    !isRecord(resilience) ||
    !["resilient", "recovering", "needs-another-strategy"].includes(String(resilience.overall)) ||
    !Array.isArray(dimensions) ||
    dimensions.length !== 4 ||
    !dimensions.every(
      (dimension) =>
        isRecord(dimension) &&
        typeof dimension.title === "string" &&
        typeof dimension.detail === "string" &&
        ["strong", "developing", "needs-attention"].includes(String(dimension.status)),
    )
  )
    return false;
  try {
    const descriptor = createSeedDescriptor(value.classCode);
    const eventOrder = createEventOrder(descriptor.seed);
    let expectedState = createEcosystemState();
    for (let index = 0; index < rounds.length; index += 1) {
      const stored = rounds[index];
      if (!isRoundOutcomeShape(stored, index + 1)) return false;
      const event = index < 2 ? null : eventOrder[index - 2];
      if (stored.eventId !== event) return false;
      const expected = resolveRound(expectedState, stored.decision, event);
      if (!deepEqual(expected, stored)) return false;
      expectedState = expected.stateAfter;
    }
  } catch {
    return false;
  }
  return true;
}
