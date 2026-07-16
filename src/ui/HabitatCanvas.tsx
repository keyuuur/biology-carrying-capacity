import { useEffect, useRef, useState } from "react";
import {
  createHabitatScene,
  type HabitatActivity,
  type HabitatAssetStatus,
  type HabitatDiagnostics,
  type HabitatSceneController,
  type ResourceLevel,
} from "../game/habitatScene";

export type HabitatCanvasProps = {
  population: number;
  foodLevel: ResourceLevel;
  waterLevel: ResourceLevel;
  spaceLevel: ResourceLevel;
  activity?: HabitatActivity;
  className?: string;
  onAssetStatus?: (status: HabitatAssetStatus) => void;
};

const hostStyle = {
  position: "relative",
  width: "100%",
  minHeight: "300px",
  overflow: "hidden",
  borderRadius: "inherit",
  background: "#c7e5eb",
} as const;

const canvasStyle = {
  display: "block",
  width: "100%",
  height: "100%",
  minHeight: "300px",
} as const;

const statusStyle = {
  position: "absolute",
  left: "12px",
  bottom: "12px",
  maxWidth: "min(90%, 430px)",
  padding: "8px 12px",
  borderRadius: "10px",
  color: "#183329",
  background: "rgba(249, 252, 244, 0.94)",
  boxShadow: "0 2px 12px rgba(30, 62, 49, 0.16)",
  fontSize: "0.875rem",
  fontWeight: 650,
  lineHeight: 1.35,
  pointerEvents: "none",
} as const;

const markerNoteStyle = {
  position: "absolute",
  right: "12px",
  bottom: "12px",
  maxWidth: "min(86%, 310px)",
  padding: "7px 10px",
  borderRadius: "10px",
  color: "#183329",
  background: "rgba(249, 252, 244, 0.92)",
  boxShadow: "0 2px 12px rgba(30, 62, 49, 0.14)",
  fontSize: "0.875rem",
  fontWeight: 650,
  lineHeight: 1.35,
  pointerEvents: "none",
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

const rendererFallbackStyle = {
  display: "grid",
  minHeight: "300px",
  placeItems: "center",
  padding: "28px",
  color: "#183329",
  background: "linear-gradient(180deg, #c7e5eb 0 52%, #78a95c 52% 100%)",
  textAlign: "center",
} as const;

const fallbackBoardStyle = {
  display: "grid",
  width: "min(100%, 38rem)",
  gap: "16px",
} as const;

const fallbackHerdStyle = {
  display: "flex",
  minHeight: "82px",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  padding: "14px",
  border: "3px solid rgba(80, 63, 38, 0.62)",
  borderRadius: "16px",
  background: "rgba(120, 169, 92, 0.74)",
} as const;

const fallbackResourcesStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "8px",
} as const;

const fallbackResourceStyle = {
  padding: "10px 6px",
  borderRadius: "10px",
  background: "rgba(249, 252, 244, 0.94)",
  lineHeight: 1.35,
} as const;

export function HabitatCanvas({
  population,
  foodLevel,
  waterLevel,
  spaceLevel,
  activity = "idle",
  className,
  onAssetStatus,
}: HabitatCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<HabitatSceneController | null>(null);
  const statusCallbackRef = useRef(onAssetStatus);
  const [assetStatus, setAssetStatus] = useState<HabitatAssetStatus>("loading");
  const [rendererFailed, setRendererFailed] = useState(false);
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
    statusCallbackRef.current = onAssetStatus;
  }, [onAssetStatus]);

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

    const syncSceneActivity = () => {
      controllerRef.current?.setActive(onscreen && !document.hidden);
    };

    const reportStatus = (status: HabitatAssetStatus) => {
      if (!active) return;
      setAssetStatus(status);
      statusCallbackRef.current?.(status);
    };

    try {
      reportStatus("loading");
      const controller = createHabitatScene({
        canvas,
        population,
        foodLevel,
        waterLevel,
        spaceLevel,
        activity,
        onAssetStatus: reportStatus,
        onDiagnostics: qaMode
          ? (nextDiagnostics) => {
              if (active) setDiagnostics(nextDiagnostics);
            }
          : undefined,
      });
      controllerRef.current = controller;

      const handleVisibilityChange = () => syncSceneActivity();
      document.addEventListener("visibilitychange", handleVisibilityChange);
      removeVisibilityListener = () =>
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange,
        );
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
        controller.dispose();
        controllerRef.current = null;
        setRendererFailed(true);
        reportStatus("fallback");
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
    } catch (error) {
      console.warn("The 3D habitat could not start.", error);
      controllerRef.current?.dispose();
      controllerRef.current = null;
      setRendererFailed(true);
      reportStatus("fallback");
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

  const fallbackMessage = rendererFailed
    ? "The optional 3D view is unavailable right now. This habitat board shows the same population and resource conditions."
    : "The habitat is using lightweight deer markers. Population numbers remain accurate.";
  const displayedPopulation = Number.isFinite(population)
    ? Math.max(0, population)
    : 0;
  const visibleMarkerCount = Math.min(10, Math.ceil(displayedPopulation / 5));
  const resourceLabels = [
    ["Food", foodLevel],
    ["Water", waterLevel],
    ["Space", spaceLevel],
  ] as const;

  return (
    <div ref={hostRef} className={className} style={hostStyle}>
      {rendererFailed ? (
        <div style={rendererFallbackStyle}>
          <div style={fallbackBoardStyle}>
            <div
              role="img"
              aria-label={`Habitat board with ${visibleMarkerCount} approximate deer markers representing a simulated population of ${displayedPopulation}. Food is ${foodLevel}, water is ${waterLevel}, and space is ${spaceLevel}.`}
              style={fallbackHerdStyle}
            >
              {Array.from({ length: visibleMarkerCount }, (_, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  style={{ fontSize: "1.8rem" }}
                >
                  ●
                </span>
              ))}
              {visibleMarkerCount === 0 ? (
                <strong>No deer markers</strong>
              ) : null}
            </div>
            <div style={fallbackResourcesStyle}>
              {resourceLabels.map(([label, level]) => (
                <div key={label} style={fallbackResourceStyle}>
                  <strong>{label}</strong>
                  <br />
                  {level}
                </div>
              ))}
            </div>
            <p role="status" style={{ margin: 0, fontWeight: 700 }}>
              {fallbackMessage} The graph and values are authoritative.
            </p>
          </div>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Three-dimensional fenced habitat showing about one deer model for every five of the ${displayedPopulation} deer in the simulation.`}
          style={canvasStyle}
        />
      )}

      {assetStatus !== "ready" && !rendererFailed ? (
        <div role="status" aria-live="polite" style={statusStyle}>
          {assetStatus === "loading"
            ? "Preparing the habitat view…"
            : fallbackMessage}
        </div>
      ) : null}

      {assetStatus === "ready" && !rendererFailed ? (
        <div style={markerNoteStyle}>
          Up to 10 markers represent the herd. The graph and values are exact.
        </div>
      ) : null}

      {qaMode ? (
        <aside style={qaPanelStyle} aria-label="Habitat QA diagnostics">
          <strong>Habitat QA</strong>
          <span data-testid="habitat-qa-fps">
            FPS: {rendererFailed ? "not applicable" : diagnostics.fps ?? "measuring"}
          </span>
          <span data-testid="habitat-qa-quality">
            Quality: {diagnostics.quality}
          </span>
          <span>
            Animation: {rendererFailed ? "paused" : diagnostics.animation}
          </span>
          <button
            type="button"
            style={qaButtonStyle}
            disabled={rendererFailed}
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
            disabled={rendererFailed}
            onClick={() => {
              const started =
                controllerRef.current?.loseContextForQa() ?? false;
              setQaNotice(
                started
                  ? "WebGL loss requested; the simple habitat should replace the canvas."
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
