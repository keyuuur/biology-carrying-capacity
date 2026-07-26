export type OptionalHabitatSupport =
  | { supported: true }
  | { supported: false; reason: "unavailable" | "reduced-data" };

type NavigatorWithConnection = Navigator & {
  connection?: { saveData?: boolean };
};

/**
 * Checks a requested enhancement before the lazy Three.js module is fetched.
 * The stable 2D board never needs this check.
 */
export function checkOptionalHabitatSupport(): OptionalHabitatSupport {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: false, reason: "unavailable" };
  }

  const connection = navigator as NavigatorWithConnection;
  if (
    connection.connection?.saveData ||
    window.matchMedia?.("(prefers-reduced-data: reduce)").matches
  ) {
    return { supported: false, reason: "reduced-data" };
  }

  try {
    const canvas = document.createElement("canvas");
    const options = { failIfMajorPerformanceCaveat: true };
    const context =
      canvas.getContext("webgl2", options) ?? canvas.getContext("webgl", options);
    if (!context) return { supported: false, reason: "unavailable" };

    // Release the short-lived capability-check context when the browser allows
    // it, so the optional preview does not consume a device's WebGL context.
    const webglContext = context as WebGLRenderingContext;
    webglContext.getExtension("WEBGL_lose_context")?.loseContext();
    return { supported: true };
  } catch {
    return { supported: false, reason: "unavailable" };
  }
}
