import { lazy, Suspense } from "react";
import type { HabitatCanvasProps } from "./HabitatCanvas";

const LazyHabitatCanvas = lazy(async () => {
  const module = await import("./HabitatCanvas");
  return { default: module.HabitatCanvas };
});

export function HabitatViewport(props: HabitatCanvasProps) {
  return (
    <Suspense
      fallback={
        <div className="habitat-loading" role="status">
          <span className="habitat-loading-mark" aria-hidden="true">
            HB
          </span>
          <strong>Preparing the optional habitat view…</strong>
        </div>
      }
    >
      <LazyHabitatCanvas {...props} />
    </Suspense>
  );
}
