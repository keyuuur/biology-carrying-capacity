import { describe, expect, it, vi } from "vitest";
import { createMissionState } from "../app/missionState";
import {
  createAnonymousResult,
  formatAnonymousReport,
} from "../learning/resultSchema";

vi.stubGlobal("crypto", { randomUUID: () => "test-result" });

describe("anonymous v2 result", () => {
  it("rejects incomplete missions", () => {
    expect(() =>
      createAnonymousResult(createMissionState({ runId: "test" }), {
        overall: "recovering",
        dimensions: [],
      }),
    ).toThrow();
  });

  it("formats a report without identity fields", () => {
    const state = {
      ...createMissionState({ runId: "test", startedAt: "start" }),
      seed: {
        classCode: "DEER2",
        seed: 1,
        rngAlgorithmVersion: "mulberry32-v1" as const,
      },
      completedAt: "complete",
      cer: {
        ...createMissionState({ runId: "other" }).cer,
        explanation: "The population followed the changing capacity.",
      },
    };
    const result = createAnonymousResult(state, {
      overall: "recovering",
      dimensions: [],
    });
    const report = formatAnonymousReport(result);
    expect(report).toContain("DEER2");
    expect(report.toLowerCase()).not.toContain("student name:");
    expect(report.toLowerCase()).toContain("no student name");
  });
});
