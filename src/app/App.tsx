import { useEffect, useReducer, useRef, useState } from "react";
import type { HabitatAssetStatus } from "../game/habitatScene";
import { validateMiniCer } from "../learning/miniCer";
import { calculateResilience } from "../learning/resilience";
import {
  createAnonymousResult,
  type AnonymousResult,
} from "../learning/resultSchema";
import { CerPanel } from "../ui/CerPanel";
import { MissionIntro } from "../ui/MissionIntro";
import { ResultsPanel } from "../ui/ResultsPanel";
import { SimulationPanel } from "../ui/SimulationPanel";
import {
  clearCompletedResult,
  clearMission,
  loadCompletedResult,
  loadMission,
  saveCompletedResult,
  saveMission,
  shouldPersistMission,
} from "./missionRepository";
import { createMissionState, missionReducer } from "./missionState";
import "./game.css";

export function App() {
  const [boot] = useState(loadMission);
  const [bootResult] = useState(loadCompletedResult);
  const [state, dispatch] = useReducer(
    missionReducer,
    boot.state ?? createMissionState(),
  );
  const [resumePending, setResumePending] = useState(Boolean(boot.state));
  const [storageNotice, setStorageNotice] = useState(boot.notice);
  const [assetStatus, setAssetStatus] = useState<HabitatAssetStatus>("loading");
  const [comparisonResult, setComparisonResult] =
    useState<AnonymousResult | null>(() => {
      if (!boot.state || !bootResult || boot.state.runId === bootResult.runId)
        return null;
      return bootResult;
    });
  const mainContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resumePending) return;
    if (!shouldPersistMission(state)) {
      clearMission();
      return;
    }
    setStorageNotice(saveMission(state));
    if (state.phase === "results") {
      const validation = validateMiniCer(state.cer, state.outcomes);
      const resilience = calculateResilience(
        state.outcomes,
        state.ecosystem,
        validation,
      );
      setStorageNotice(
        saveCompletedResult(createAnonymousResult(state, resilience)),
      );
    }
  }, [resumePending, state]);

  useEffect(() => {
    const heading =
      mainContentRef.current?.querySelector<HTMLElement>('h1[tabindex="-1"]');
    (heading ?? mainContentRef.current)?.focus({ preventScroll: true });
  }, [state.phase, state.ecosystem.round, state.stewardshipStep]);

  const startOver = () => {
    clearMission();
    clearCompletedResult();
    dispatch({ type: "restart-new-code" });
    setResumePending(false);
    setStorageNotice(null);
  };

  const clearResult = () => {
    clearMission();
    clearCompletedResult();
    dispatch({ type: "restart-new-code" });
    setStorageNotice("Saved mission and result cleared from this device.");
    setComparisonResult(null);
  };

  const replaySameSeason = () => {
    const validation = validateMiniCer(state.cer, state.outcomes);
    const resilience = calculateResilience(
      state.outcomes,
      state.ecosystem,
      validation,
    );
    setComparisonResult(createAnonymousResult(state, resilience));
    dispatch({ type: "restart-same-code" });
  };

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <div className="app-brand" aria-label="Habitat Balance Lab">
        <span className="brand-mark" aria-hidden="true">
          HB
        </span>
        <div>
          <strong>Habitat Balance Lab</strong>
          <small>Anonymous stewardship mission</small>
        </div>
      </div>

      {resumePending && boot.state ? (
        <main className="resume-card">
          <p className="eyebrow">Saved on this device</p>
          <h1>Continue your habitat mission?</h1>
          <p>
            Class code{" "}
            <strong>{boot.state.seed?.classCode ?? "not entered"}</strong> ·
            round {boot.state.ecosystem.round} of 8 · phase{" "}
            {boot.state.phase.replace("-", " ")}
          </p>
          <div>
            <button
              type="button"
              className="primary-button"
              onClick={() => setResumePending(false)}
            >
              Continue mission
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={startOver}
            >
              Start over
            </button>
          </div>
        </main>
      ) : (
        <div id="main-content" ref={mainContentRef} tabIndex={-1}>
          {state.phase === "briefing" ? (
            <MissionIntro
              state={state}
              dispatch={dispatch}
              notice={storageNotice}
            />
          ) : null}
          {state.phase === "baseline" || state.phase === "stewardship" ? (
            <SimulationPanel
              state={state}
              dispatch={dispatch}
              assetStatus={assetStatus}
              onAssetStatus={setAssetStatus}
            />
          ) : null}
          {state.phase === "mini-cer" ? (
            <CerPanel state={state} dispatch={dispatch} />
          ) : null}
          {state.phase === "results" ? (
            <ResultsPanel
              state={state}
              previousResult={comparisonResult}
              onReplay={replaySameSeason}
              onNewCode={() => {
                setComparisonResult(null);
                dispatch({ type: "restart-new-code" });
              }}
              onClear={clearResult}
            />
          ) : null}
        </div>
      )}

      {storageNotice && state.phase !== "briefing" ? (
        <p className="storage-notice" role="status">
          {storageNotice}
        </p>
      ) : null}
      <footer className="app-footer">
        <span>Anonymous classroom simulation</span>
        <span>No score · No login · No data sent</span>
      </footer>
    </div>
  );
}
