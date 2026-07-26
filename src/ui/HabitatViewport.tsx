import { lazy, Suspense, useEffect, useState } from "react";
import type {
  HabitatAssetStatus,
  HabitatFallbackReason,
  HabitatVisualState,
} from "../game/habitatScene";
import { HabitatEvidenceBoard } from "./HabitatEvidenceBoard";
import { checkOptionalHabitatSupport } from "./habitatWebglSupport";

const LazyHabitatCanvas = lazy(async () => {
  const module = await import("./HabitatCanvas");
  return { default: module.HabitatCanvas };
});

export type HabitatViewportProps = HabitatVisualState & {
  className?: string;
  /** @deprecated Asset status is now local to the optional 3D enhancement. */
  onAssetStatus?: (status: HabitatAssetStatus) => void;
};

const FALLBACK_NOTICES: Record<HabitatFallbackReason, string> = {
  unavailable: "Optional 3D is unavailable on this device. The habitat board is ready to use.",
  "context-lost": "The optional 3D view stopped. The habitat board is still ready to use.",
  "reduced-data": "Optional 3D is off to use less data. The habitat board is ready to use.",
  performance: "Optional 3D was paused to keep the game responsive. The habitat board is ready to use.",
};

function usesHabitatQaMode() {
  return (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("qa") === "habitat"
  );
}

/**
 * Starts with the fully supported board. The Three.js chunk is requested only
 * after an explicit student action, or an explicit habitat QA URL.
 */
export function HabitatViewport({
  className,
  onAssetStatus,
  ...visualState
}: HabitatViewportProps) {
  const [showThree, setShowThree] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [notice, setNotice] = useState("");
  const qaMode = usesHabitatQaMode();

  const returnToBoard = (reason?: HabitatFallbackReason) => {
    setShowThree(false);
    if (reason) {
      setBlocked(true);
      setNotice(FALLBACK_NOTICES[reason]);
      onAssetStatus?.("fallback");
    }
  };

  const requestThree = () => {
    if (blocked) return;
    const support = checkOptionalHabitatSupport();
    if (!support.supported) {
      returnToBoard(support.reason);
      return;
    }
    setNotice("");
    setShowThree(true);
  };

  useEffect(() => {
    if (qaMode) requestThree();
    // The QA URL is an explicit diagnostic opt-in. It remains the only
    // automatic path to the lazy Three.js renderer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const controls = (
    <div className="habitat-viewport__controls">
      {showThree ? (
        <button type="button" onClick={() => returnToBoard()}>
          Return to habitat board
        </button>
      ) : blocked ? (
        <span className="habitat-viewport__notice" role="status" aria-live="polite">
          {notice}
        </span>
      ) : (
        <button type="button" onClick={requestThree}>
          View optional 3D habitat
        </button>
      )}
    </div>
  );

  return (
    <div className={`habitat-viewport ${className ?? ""}`.trim()}>
      {showThree ? (
        <Suspense
          fallback={
            <HabitatEvidenceBoard
              {...visualState}
              notice="Opening the optional 3D habitat. The board remains accurate."
            />
          }
        >
          <LazyHabitatCanvas
            {...visualState}
            onAssetStatus={onAssetStatus}
            onFallback={returnToBoard}
          />
        </Suspense>
      ) : (
        <HabitatEvidenceBoard {...visualState} notice={notice || undefined} />
      )}
      {controls}
    </div>
  );
}
