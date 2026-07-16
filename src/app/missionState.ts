import {
  createEcosystemState,
  resolveRound,
} from "../simulation/carryingCapacityModel";
import { createSeededEventOrder } from "../simulation/seededEvents";
import type {
  EcosystemState,
  EventId,
  PopulationPrediction,
  RoundOutcome,
  SeedDescriptor,
  StewardshipActionId,
  StewardshipDecision,
} from "../simulation/types";
import {
  createMiniCerDraft,
  validateMiniCer,
  type MiniCerDraft,
} from "../learning/miniCer";
import { STEWARDSHIP_ACTIONS } from "../simulation/catalogs";

export type MissionPhase =
  | "briefing"
  | "baseline"
  | "stewardship"
  | "mini-cer"
  | "results";
export type StewardshipStep = "choose" | "committed" | "revealed" | "resolved";
export type BaselineStep = "ready" | "review";

export interface DecisionDraft {
  actionId: StewardshipActionId | null;
  prediction: PopulationPrediction | null;
}

export interface MissionState {
  schemaVersion: "2.1.0";
  simulationVersion: "2.0.0";
  runId: string;
  startedAt: string;
  completedAt: string | null;
  phase: MissionPhase;
  classCodeInput: string;
  seed: SeedDescriptor | null;
  eventOrder: EventId[];
  ecosystem: EcosystemState;
  outcomes: RoundOutcome[];
  baselinePrediction: PopulationPrediction | null;
  baselineStep: BaselineStep;
  decisionDraft: DecisionDraft;
  committedDecision: StewardshipDecision | null;
  stewardshipStep: StewardshipStep;
  revealedEvent: EventId | null;
  cer: MiniCerDraft;
  cerCheckAttempts: 0 | 1 | 2;
}

export type MissionAction =
  | { type: "set-class-code"; value: string }
  | { type: "set-baseline-prediction"; value: PopulationPrediction }
  | { type: "start-mission" }
  | { type: "run-baseline-round" }
  | { type: "continue-baseline" }
  | { type: "choose-action"; value: StewardshipActionId }
  | { type: "set-stewardship-prediction"; value: PopulationPrediction }
  | { type: "commit-decision" }
  | { type: "reveal-event" }
  | { type: "resolve-stewardship-round" }
  | { type: "continue-stewardship" }
  | { type: "set-cer"; value: MiniCerDraft }
  | { type: "check-cer-evidence" }
  | { type: "complete-mission"; completedAt?: string }
  | { type: "restart-same-code" }
  | { type: "restart-new-code" };

function fallbackRunIdPart(value: number): string {
  return Math.max(0, Math.floor(value)).toString(36);
}

export function createRunId(): string {
  const localCrypto = globalThis.crypto;
  if (typeof localCrypto?.randomUUID === "function") {
    try {
      return `anonymous-${localCrypto.randomUUID()}`;
    } catch {
      // Continue to a local-only fallback when a restricted browser rejects it.
    }
  }
  if (typeof localCrypto?.getRandomValues === "function") {
    try {
      const values = localCrypto.getRandomValues(new Uint32Array(4));
      return `anonymous-${[...values]
        .map((value) => value.toString(16).padStart(8, "0"))
        .join("")}`;
    } catch {
      // Continue to the last-resort local identifier below.
    }
  }
  const performanceTime =
    typeof globalThis.performance?.now === "function"
      ? globalThis.performance.now()
      : 0;
  return `anonymous-${fallbackRunIdPart(Date.now())}-${fallbackRunIdPart(
    performanceTime * 1_000,
  )}-${fallbackRunIdPart(Math.random() * 0x1_0000_0000)}`;
}

export function createMissionState(
  options: {
    runId?: string;
    startedAt?: string;
    classCodeInput?: string;
  } = {},
): MissionState {
  return {
    schemaVersion: "2.1.0",
    simulationVersion: "2.0.0",
    runId: options.runId ?? createRunId(),
    startedAt: options.startedAt ?? new Date().toISOString(),
    completedAt: null,
    phase: "briefing",
    classCodeInput: options.classCodeInput ?? "",
    seed: null,
    eventOrder: [],
    ecosystem: createEcosystemState(),
    outcomes: [],
    baselinePrediction: null,
    baselineStep: "ready",
    decisionDraft: { actionId: null, prediction: null },
    committedDecision: null,
    stewardshipStep: "choose",
    revealedEvent: null,
    cer: createMiniCerDraft(),
    cerCheckAttempts: 0,
  };
}

export function missionReducer(
  state: MissionState,
  action: MissionAction,
): MissionState {
  switch (action.type) {
    case "set-class-code":
      return state.phase === "briefing"
        ? { ...state, classCodeInput: action.value }
        : state;
    case "set-baseline-prediction":
      return state.phase === "briefing"
        ? { ...state, baselinePrediction: action.value }
        : state;
    case "start-mission": {
      if (state.phase !== "briefing" || !state.baselinePrediction) return state;
      try {
        const seeded = createSeededEventOrder(state.classCodeInput);
        return {
          ...state,
          phase: "baseline",
          classCodeInput: seeded.descriptor.classCode,
          seed: seeded.descriptor,
          eventOrder: seeded.events,
        };
      } catch {
        return state;
      }
    }
    case "run-baseline-round": {
      if (
        state.phase !== "baseline" ||
        state.baselineStep !== "ready" ||
        state.ecosystem.round >= 2
      )
        return state;
      const outcome = resolveRound(state.ecosystem, null, null);
      return {
        ...state,
        ecosystem: outcome.stateAfter,
        outcomes: [...state.outcomes, outcome],
        baselineStep: "review",
        stewardshipStep: "choose",
      };
    }
    case "continue-baseline": {
      if (state.phase !== "baseline" || state.baselineStep !== "review")
        return state;
      return state.ecosystem.round === 2
        ? { ...state, phase: "stewardship", baselineStep: "ready" }
        : { ...state, baselineStep: "ready" };
    }
    case "choose-action": {
      if (state.phase !== "stewardship" || state.stewardshipStep !== "choose")
        return state;
      const resource = STEWARDSHIP_ACTIONS[action.value].resource;
      if (state.ecosystem.baseResources[resource] >= 50) return state;
      return {
        ...state,
        decisionDraft: { ...state.decisionDraft, actionId: action.value },
      };
    }
    case "set-stewardship-prediction": {
      if (state.phase !== "stewardship" || state.stewardshipStep !== "choose")
        return state;
      return {
        ...state,
        decisionDraft: { ...state.decisionDraft, prediction: action.value },
      };
    }
    case "commit-decision": {
      if (
        state.phase !== "stewardship" ||
        state.stewardshipStep !== "choose" ||
        !state.decisionDraft.actionId ||
        !state.decisionDraft.prediction
      )
        return state;
      const resource =
        STEWARDSHIP_ACTIONS[state.decisionDraft.actionId].resource;
      if (state.ecosystem.baseResources[resource] >= 50) return state;
      const decision: StewardshipDecision = {
        round: state.ecosystem.round + 1,
        actionId: state.decisionDraft.actionId,
        prediction: state.decisionDraft.prediction,
      };
      return {
        ...state,
        committedDecision: decision,
        stewardshipStep: "committed",
      };
    }
    case "reveal-event": {
      if (
        state.phase !== "stewardship" ||
        state.stewardshipStep !== "committed"
      )
        return state;
      const event = state.eventOrder[state.ecosystem.round - 2];
      if (!event) return state;
      return { ...state, revealedEvent: event, stewardshipStep: "revealed" };
    }
    case "resolve-stewardship-round": {
      if (
        state.phase !== "stewardship" ||
        state.stewardshipStep !== "revealed" ||
        !state.committedDecision ||
        !state.revealedEvent ||
        state.ecosystem.round >= 8
      )
        return state;
      const outcome = resolveRound(
        state.ecosystem,
        state.committedDecision,
        state.revealedEvent,
      );
      return {
        ...state,
        ecosystem: outcome.stateAfter,
        outcomes: [...state.outcomes, outcome],
        stewardshipStep: "resolved",
      };
    }
    case "continue-stewardship": {
      if (state.phase !== "stewardship" || state.stewardshipStep !== "resolved")
        return state;
      if (state.ecosystem.round === 8) return { ...state, phase: "mini-cer" };
      return {
        ...state,
        decisionDraft: { actionId: null, prediction: null },
        committedDecision: null,
        revealedEvent: null,
        stewardshipStep: "choose",
      };
    }
    case "set-cer":
      return state.phase === "mini-cer"
        ? { ...state, cer: structuredClone(action.value) }
        : state;
    case "check-cer-evidence": {
      if (
        state.phase !== "mini-cer" ||
        !validateMiniCer(state.cer, state.outcomes).complete
      )
        return state;
      return {
        ...state,
        cerCheckAttempts: Math.min(2, state.cerCheckAttempts + 1) as 0 | 1 | 2,
      };
    }
    case "complete-mission": {
      const validation = validateMiniCer(state.cer, state.outcomes);
      if (
        state.phase !== "mini-cer" ||
        !validation.complete ||
        state.cerCheckAttempts < 1
      )
        return state;
      return {
        ...state,
        phase: "results",
        completedAt: action.completedAt ?? new Date().toISOString(),
      };
    }
    case "restart-same-code":
      return createMissionState({
        classCodeInput: state.seed?.classCode ?? state.classCodeInput,
      });
    case "restart-new-code":
      return createMissionState();
  }
}
