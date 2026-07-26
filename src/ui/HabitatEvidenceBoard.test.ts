import { describe, expect, it } from "vitest";
import { habitatMarkerCount } from "./habitatVisuals";

describe("habitatMarkerCount", () => {
  it("uses one marker for roughly every five deer and caps the visual herd", () => {
    expect(habitatMarkerCount(0)).toBe(0);
    expect(habitatMarkerCount(1)).toBe(1);
    expect(habitatMarkerCount(30)).toBe(6);
    expect(habitatMarkerCount(50)).toBe(10);
    expect(habitatMarkerCount(99)).toBe(10);
  });

  it("does not render an invalid or negative population as deer markers", () => {
    expect(habitatMarkerCount(-10)).toBe(0);
    expect(habitatMarkerCount(Number.NaN)).toBe(0);
  });
});
