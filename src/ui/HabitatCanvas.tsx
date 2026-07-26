import { useEffect, useRef, useState } from "react";
import {
  createHabitatScene,
  type HabitatAssetStatus,
  type HabitatDiagnostics,
  type HabitatFallbackReason,
  type HabitatSceneController,
  type HabitatVisualState,
} from "../game/habitatScene";
import { HabitatEvidenceBoard } from "./HabitatEvidenceBoard";

export type HabitatCanvasProps = HabitatVisualState & {
  className?: string;
  onAssetStatus?: (status: HabitatAssetStatus) => void;
  onFallback?: (reason: HabitatFallbackReason) => void;
};

const hostStyle = {
  position: "relative",
  width: "100%",
  minHeight: "inherit",
  overflow: "hidden",
  borderRadius: "inherit",
  background: "#c7e5eb",
} as const;

const canvasStyle = {
  display: "block",
  width: "100%",
  height: "100%",
  minHeight: "inherit",
} as const;

const qaPanelStyle = {
  position: "absolute",
  top: "12px",
  right: "12px",
  zIndex: 4,
  display: "grid",
  width: "min(88%, 250px)",
  gap: "8px",
  padding: "12px",
  border: "2px solid #183329",
  borderRadius: "12px",
  color: "#183329",
  background: "rgba(249, 252, 244, 0.97)",
  boxShadow: "0 3px 16px rgba(30, 62, 49, 0.22)",
  fontSize: "0.875rem",
  lineHeight: 1.35,
} as const;

const qaButtonStyle = {
  minHeight: "48px",
  padding: "8px 12px",
  border: "2px solid #183329",
  borderRadius: "10px",
  color: "#183329",
  background: "#ffffff",
  font: "inherit",
  fontWeight: 700,
} as const;

export function HabitatCanvas({
  population,
  foodLevel,
  waterLevel,
  spaceLevel,
  activity = "idle",
  className,
  onAssetStatus,
  onFallback,
}: HabitatCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<HabitatSceneController | null>(null);
  const fallbackCallbackRef = useRef(onFallback);
  const statusCallbackRef = useRef(onAssetStatus);
  const [rendererReady, setRendererReady] = useState(false);
  const [diagnostics, setDiagnostics] = useState<HabitatDiagnostics>({
    fps: null,
    quality: "standard",
    animation: "running",
  });
  const [qaNotice, setQaNotice] = useState("");
  const qaMode =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("qa") === "habitat";

  useEffect(() => {
    fallbackCallbackRef.current = onFallback;
    statusCallbackRef.current = onAssetStatus;
  }, [onFallback, onAssetStatus]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    let observer: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    let resizeFrame = 0;
    let lastWidth = -1;
    let lastHeight = -1;
    let removeWindowResize: () => void = () => {};
    let removeContextListener: () => void = () => {};
    let removeVisibilityListener: () => void = () => {};
    let active = true;
    let onscreen = true;
    let failed = false;

    const syncSceneActivity = () => {
      controllerRef.current?.setActive(onscreen && !document.hidden);
    };

    const fail = (reason: HabitatFallbackReason) => {
      if (!active || failed) return;
      failed = true;
      setRendererReady(false);
      controllerRef.current?.dispose();
      controllerRef.current = null;
      statusCallbackRef.current?.("fallback");
      fallbackCallbackRef.current?.(reason);
    };

    try {
      const controller = createHabitatScene({
        canvas,
        population,
        foodLevel,
        waterLevel,
        spaceLevel,
        activity,
        onAssetStatus: (status) => statusCallbackRef.current?.(status),
        onFallback: fail,
        onDiagnostics: qaMode
          ? (nextDiagnostics) => {
              if (active) setDiagnostics(nextDiagnostics);
            }
          : undefined,
      });
      controllerRef.current = controller;
      setRendererReady(true);

      const handleVisibilityChange = () => syncSceneActivity();
      document.addEventListener("visibilitychange", handleVisibilityChange);
      removeVisibilityListener = () =>
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (typeof IntersectionObserver !== "undefined") {
        intersectionObserver = new IntersectionObserver(
          ([entry]) => {
            onscreen = entry?.isIntersecting ?? true;
            syncSceneActivity();
          },
          { threshold: 0.01 },
        );
        intersectionObserver.observe(host);
      }

      const handleContextLost = (event: Event) => {
        event.preventDefault();
        fail("context-lost");
      };
      canvas.addEventListener("webglcontextlost", handleContextLost);
      removeContextListener = () =>
        canvas.removeEventListener("webglcontextlost", handleContextLost);

      const resize = () => {
        const bounds = host.getBoundingClientRect();
        const width = Math.max(1, Math.round(bounds.width));
        const height = Math.max(1, Math.round(bounds.height));
        if (width === lastWidth && height === lastHeight) return;

        lastWidth = width;
        lastHeight = height;
        controller.resize(width, height);
      };

      const scheduleResize = () => {
        if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
        resizeFrame = window.requestAnimationFrame(() => {
          resizeFrame = 0;
          resize();
        });
      };

      resize();
      if (typeof ResizeObserver === "undefined") {
        window.addEventListener("resize", scheduleResize);
        removeWindowResize = () =>
          window.removeEventListener("resize", scheduleResize);
      } else {
        observer = new ResizeObserver(scheduleResize);
        observer.observe(host);
      }
    } catch {
      fail("unavailable");
    }

    return () => {
      active = false;
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      observer?.disconnect();
      intersectionObserver?.disconnect();
      removeWindowResize();
      removeContextListener();
      removeVisibilityListener();
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
    // The controller receives live values through the update effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.update({
      population,
      foodLevel,
      waterLevel,
      spaceLevel,
      activity,
    });
  }, [population, foodLevel, waterLevel, spaceLevel, activity]);

  return (
    <div
      ref={hostRef}
      className={`habitat-three-canvas ${rendererReady ? "" : "habitat-three-canvas--not-ready"} ${className ?? ""}`.trim()}
      style={hostStyle}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Three-dimensional fenced habitat showing about one deer model for every five of the ${Math.max(0, population)} deer in the simulation.`}
        style={canvasStyle}
      />
      {!rendererReady ? (
        <div className="habitat-three-canvas__loading">
          <HabitatEvidenceBoard
            population={population}
            foodLevel={foodLevel}
            waterLevel={waterLevel}
            spaceLevel={spaceLevel}
            activity={activity}
            notice="Opening the optional 3D habitat. The board remains accurate."
          />
        </div>
      ) : null}
      {qaMode ? (
        <aside style={qaPanelStyle} aria-label="Habitat QA diagnostics">
          <strong>Habitat QA</strong>
          <span data-testid="habitat-qa-fps">
            FPS: {diagnostics.fps ?? "measuring"}
          </span>
          <span data-testid="habitat-qa-quality">Quality: {diagnostics.quality}</span>
          <span>Animation: {diagnostics.animation}</span>
          <button
            type="button"
            style={qaButtonStyle}
            onClick={() => {
              controllerRef.current?.forceLowQualityForQa();
              setQaNotice("Low-quality rendering requested.");
            }}
          >
            Test low quality
          </button>
          <button
            type="button"
            style={qaButtonStyle}
            onClick={() => {
              const started = controllerRef.current?.loseContextForQa() ?? false;
              setQaNotice(
                started
                  ? "WebGL loss requested; the habitat board should replace the canvas."
                  : "This browser did not expose the WebGL context-loss test.",
              );
            }}
          >
            Test WebGL fallback
          </button>
          {qaNotice ? <span aria-live="polite">{qaNotice}</span> : null}
        </aside>
      ) : null}
    </div>
  );
}
