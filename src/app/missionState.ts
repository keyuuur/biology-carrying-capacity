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

export type MissionPhase =
  | "briefing"
  | "baseline"
  | "stewardship"
  | "mini-cer"
  | "results";
export type StewardshipStep = "choose" | "committed" | "revealed" | "resolved";

export interface DecisionDraft {
  actionId: StewardshipActionId | null;
  prediction: PopulationPrediction | null;
}

export interface MissionState {
  schemaVersion: "2.0.0";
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
  decisionDraft: DecisionDraft;
  committedDecision: StewardshipDecision | null;
  stewardshipStep: StewardshipStep;
  revealedEvent: EventId | null;
  cer: MiniCerDraft;
}

export type MissionAction =
  | { type: "set-class-code"; value: string }
  | { type: "set-baseline-prediction"; value: PopulationPrediction }
  | { type: "start-mission" }
  | { type: "run-baseline-round" }
  | { type: "choose-action"; value: StewardshipActionId }
  | { type: "set-stewardship-prediction"; value: PopulationPrediction }
  | { type: "commit-decision" }
  | { type: "reveal-event" }
  | { type: "resolve-stewardship-round" }
  | { type: "continue-stewardship" }
  | { type: "set-cer"; value: MiniCerDraft }
  | { type: "complete-mission"; completedAt?: string }
  | { type: "restart-same-code" }
  | { type: "restart-new-code" };

function createRunId() {
  return `anonymous-${crypto.randomUUID()}`;
}

export function createMissionState(
  options: {
    runId?: string;
    startedAt?: string;
    classCodeInput?: string;
  } = {},
): MissionState {
  return {
    schemaVersion: "2.0.0",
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
    decisionDraft: { actionId: null, prediction: null },
    committedDecision: null,
    stewardshipStep: "choose",
    revealedEvent: null,
    cer: createMiniCerDraft(),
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
      if (state.phase !== "baseline" || state.ecosystem.round >= 2)
        return state;
      const outcome = resolveRound(state.ecosystem, null, null);
      return {
        ...state,
        phase: outcome.round === 2 ? "stewardship" : "baseline",
        ecosystem: outcome.stateAfter,
        outcomes: [...state.outcomes, outcome],
        stewardshipStep: "choose",
      };
    }
    case "choose-action": {
      if (state.phase !== "stewardship" || state.stewardshipStep !== "choose")
        return state;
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
    case "complete-mission": {
      if (
        state.phase !== "mini-cer" ||
        !validateMiniCer(state.cer, state.outcomes).complete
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
