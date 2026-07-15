import { describe, expect, it } from "vitest";
import {
  createSeededEventOrder,
  createSeedDescriptor,
  normalizeClassCode,
} from "./seededEvents";

describe("shared class code events", () => {
  it("normalizes only the approved characters", () => {
    expect(normalizeClassCode(" deer-2 ")).toBe("DEER2");
    expect(normalizeClassCode("A1BC")).toBeNull();
    expect(normalizeClassCode("ABC")).toBeNull();
    expect(normalizeClassCode("ABC_2")).toBeNull();
  });

  it.each([
    [
      "DEER2",
      3130494567,
      [
        "emigration",
        "immigration",
        "severe-storm",
        "good-growing-season",
        "drought",
        "disease",
      ],
    ],
    [
      "HAB42",
      2957821300,
      [
        "disease",
        "drought",
        "immigration",
        "emigration",
        "good-growing-season",
        "severe-storm",
      ],
    ],
    [
      "K9LAB",
      1626682218,
      [
        "drought",
        "immigration",
        "disease",
        "severe-storm",
        "emigration",
        "good-growing-season",
      ],
    ],
  ])("locks the golden sequence for %s", (code, seed, order) => {
    expect(createSeedDescriptor(code).seed).toBe(seed);
    expect(createSeededEventOrder(code).events).toEqual(order);
  });

  it("contains every event exactly once", () => {
    const events = createSeededEventOrder("DEER2").events;
    expect(new Set(events).size).toBe(6);
    expect(events).toHaveLength(6);
  });
});
