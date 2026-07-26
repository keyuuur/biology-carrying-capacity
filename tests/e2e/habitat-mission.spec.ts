import { expect, test, type Page, type TestInfo } from "@playwright/test";

const MISSION_KEY = "habitat-balance:mission:v2";
const RESULT_KEY = "habitat-balance:result:v2";

const STRATEGIES = {
  DEER2: [
    "Restore native forage",
    "Restore native forage",
    "Restore native forage",
    "Restore native forage",
    "Protect the water source",
    "Protect the water source",
  ],
  HAB42: [
    "Protect the water source",
    "Restore habitat space",
    "Restore native forage",
    "Protect the water source",
    "Restore habitat space",
    "Restore native forage",
  ],
  K9LAB: [
    "Protect the water source",
    "Restore native forage",
    "Protect the water source",
    "Restore habitat space",
    "Restore native forage",
    "Restore habitat space",
  ],
} as const;

type StoredMission = {
  phase: string;
  baselineStep: string;
  stewardshipStep: string;
  runId: string;
  ecosystem: { round: number };
  outcomes: Array<{
    round: number;
    deerBefore: number;
    deerAfter: number;
    carryingCapacity: number;
    eventId: string | null;
    demographics: {
      births: number;
      naturalDeaths: number;
      densityDeaths: number;
      eventDeaths: number;
      immigration: number;
      emigration: number;
    };
  }>;
};

async function storedMission(page: Page): Promise<StoredMission | null> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw).missionState : null;
  }, MISSION_KEY);
}

async function waitForStored(
  page: Page,
  predicate: (state: StoredMission) => boolean,
) {
  await expect
    .poll(async () => {
      const state = await storedMission(page);
      return Boolean(state && predicate(state));
    })
    .toBe(true);
}

async function startMission(
  page: Page,
  code: keyof typeof STRATEGIES,
  beforeEnter?: () => Promise<void>,
) {
  await page.goto("/");
  await page.evaluate(([missionKey, resultKey]) => {
    localStorage.removeItem(missionKey);
    localStorage.removeItem(resultKey);
  }, [MISSION_KEY, RESULT_KEY]);
  await page.reload();
  await page.getByLabel(/Shared class code/i).fill(code);
  await page.getByRole("radio", { name: /Stay near 30/i }).check();
  await beforeEnter?.();
  await page.getByRole("button", { name: /Enter the habitat/i }).click();
  await waitForStored(page, (state) => state.phase === "baseline");
}

async function runBaselines(page: Page, refreshAfterFirstReview = false) {
  await page.getByRole("button", { name: /Resolve baseline round 1/i }).click();
  await expect(page.getByRole("heading", { name: /Baseline round 1 review/i })).toBeVisible();
  await waitForStored(
    page,
    (state) => state.ecosystem.round === 1 && state.baselineStep === "review",
  );

  if (refreshAfterFirstReview) {
    await page.reload();
    await page.getByRole("button", { name: /Continue mission/i }).click();
    await expect(page.getByRole("heading", { name: /Baseline round 1 review/i })).toBeVisible();
  }

  await page
    .getByRole("button", { name: /Continue to baseline round 2/i })
    .click();
  await page.getByRole("button", { name: /Resolve baseline round 2/i }).click();
  await expect(page.getByRole("heading", { name: /Baseline round 2 review/i })).toBeVisible();
  await page.getByRole("button", { name: /Begin stewardship/i }).click();
  await expect(page.getByRole("heading", { name: /Stewardship round 3$/i })).toBeVisible();
}

async function runStewardship(
  page: Page,
  actions: readonly string[],
  refreshAfterFirstCommit = false,
  afterFirstOutcome?: () => Promise<void>,
) {
  for (let index = 0; index < actions.length; index += 1) {
    await page.getByRole("radio", { name: new RegExp(actions[index], "i") }).check();
    await page.getByRole("radio", { name: /Increase by 2 or more/i }).check();
    await page.getByRole("button", { name: /Commit action and prediction/i }).click();
    await waitForStored(page, (state) => state.stewardshipStep === "committed");

    if (refreshAfterFirstCommit && index === 0) {
      const eventOrderBefore = await page.evaluate((key) => {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw).missionState.eventOrder : null;
      }, MISSION_KEY);
      await page.reload();
      await page.getByRole("button", { name: /Continue mission/i }).click();
      await expect(page.getByRole("heading", { name: /Choices locked/i })).toBeVisible();
      expect(
        await page.evaluate((key) => {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw).missionState.eventOrder : null;
        }, MISSION_KEY),
      ).toEqual(eventOrderBefore);
    }

    await page.getByRole("button", { name: /Reveal shared event/i }).click();
    await page.getByRole("button", { name: /Resolve round/i }).click();
    await expect(page.getByText(/Round \d+ story/i)).toBeVisible();
    if (index === 0) await afterFirstOutcome?.();
    await page
      .getByRole("button", {
        name: index === actions.length - 1 ? /Build mini-CER/i : /Continue to round/i,
      })
      .click();
  }
}

async function completeCer(page: Page) {
  const state = await storedMission(page);
  const baseline = state?.outcomes.find((round) => round.round === 2);
  const evidence = state?.outcomes.find(
    (round) => round.round >= 3 && round.deerAfter !== baseline?.deerAfter,
  );
  if (!evidence) throw new Error("No changed stewardship evidence point was found.");

  await page.getByRole("radio", { name: /Births, deaths, or movement/i }).check();
  await page.getByLabel(/Baseline evidence/i).selectOption("2");
  await page.locator('input[name="stewardship-evidence"]').first().check();
  const selectedEvidence = await page
    .locator('input[name="stewardship-evidence"]:checked')
    .evaluate((input) =>
      Number(input.closest("label")?.textContent?.match(/Round (\d+)/)?.[1]),
    );
  const selected = state?.outcomes.find((round) => round.round === selectedEvidence) ?? evidence;
  await page.getByLabel(/Important event or limiting resource/i).selectOption({ index: 1 });
  const capacityChoice =
    selected.carryingCapacity > (baseline?.carryingCapacity ?? 30)
      ? "increased"
      : selected.carryingCapacity < (baseline?.carryingCapacity ?? 30)
        ? "decreased"
        : "stayed similar";
  await page.getByRole("radio", { name: capacityChoice, exact: true }).check();

  await page.getByRole("checkbox", { name: "births", exact: true }).check();
  if (
    selected.demographics.naturalDeaths +
      selected.demographics.densityDeaths +
      selected.demographics.eventDeaths >
    0
  ) {
    await page.getByRole("checkbox", { name: "deaths", exact: true }).check();
  }
  if (selected.demographics.immigration > 0) {
    await page.getByRole("checkbox", { name: "immigration", exact: true }).check();
  }
  if (selected.demographics.emigration > 0) {
    await page.getByRole("checkbox", { name: "emigration", exact: true }).check();
  }

  const delta = selected.deerAfter - selected.deerBefore;
  await page
    .locator('input[name="population-direction"]')
    .nth(delta >= 2 ? 0 : delta <= -2 ? 1 : 2)
    .check();
  await page
    .getByLabel(/Explain the connection/i)
    .fill(
      "The causal record connects the limiting resource or event to K and to the births, deaths, or movement that changed N.",
    );
  await page.getByRole("button", { name: /Check evidence/i }).click();

  const viewResults = page.getByRole("button", { name: /View resilience profile/i });
  if (await viewResults.isVisible()) {
    await viewResults.click();
  } else {
    await page.getByRole("button", { name: /Finish with current response/i }).click();
  }
  await expect(page.getByRole("button", { name: /Replay this class season/i })).toBeVisible();
  await waitForStored(page, (saved) => saved.phase === "results");
}

async function completeMission(
  page: Page,
  code: keyof typeof STRATEGIES,
  options: { refreshBaseline?: boolean; refreshCommit?: boolean } = {},
) {
  await startMission(page, code);
  await runBaselines(page, options.refreshBaseline);
  await runStewardship(page, STRATEGIES[code], options.refreshCommit);
  await completeCer(page);
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
}

test.beforeEach(async ({ page }, testInfo) => {
  // Browser regression tests exercise the fully supported deterministic
  // fallback. Physical-device and QA-panel checks cover the optional 3D path.
  if (testInfo.title.includes("QA controls")) return;
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (String(kind).startsWith("webgl")) return null;
      return original.call(this, kind, ...args);
    } as typeof original;
  });
});

test("golden mission survives both refresh checkpoints and clipboard fallback", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    Object.defineProperty(Crypto.prototype, "randomUUID", {
      configurable: true,
      value: undefined,
    });
  });

  await startMission(page, "DEER2", () => capture(page, testInfo, "deer2-briefing"));
  await runBaselines(page, true);
  await capture(page, testInfo, "deer2-action");
  await runStewardship(page, STRATEGIES.DEER2, true, () =>
    capture(page, testInfo, "deer2-outcome"),
  );
  await capture(page, testInfo, "deer2-mini-cer");
  await completeCer(page);
  await capture(page, testInfo, "golden-results");

  const state = await storedMission(page);
  expect(state?.runId).toMatch(/^anonymous-[0-9a-f]{32}$/);
  expect(state?.outcomes).toHaveLength(8);
  expect(state?.outcomes.slice(2).map((round) => round.eventId)).toEqual([
    "emigration",
    "immigration",
    "severe-storm",
    "good-growing-season",
    "drought",
    "disease",
  ]);

  await page.getByRole("button", { name: /Copy anonymous report/i }).click();
  await expect(page.getByText(/Anonymous report copied/i)).toBeVisible();

  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("blocked")) },
    });
  });
  await page.getByRole("button", { name: /Copy anonymous report/i }).click();
  await expect(page.getByLabel(/Exact anonymous report text/i)).toBeVisible();
  await page.getByRole("button", { name: /Select report text/i }).click();
  await expect(page.getByText(/Report text selected/i)).toBeVisible();

  const accessibilitySmoke = await page.evaluate(() => ({
    unnamedButtons: [...document.querySelectorAll("button")].filter(
      (button) =>
        !button.textContent?.trim() &&
        !button.getAttribute("aria-label") &&
        !button.getAttribute("aria-labelledby"),
    ).length,
    unlabeledFields: [
      ...document.querySelectorAll("input, select, textarea"),
    ].filter((field) => {
      const control = field as HTMLInputElement;
      return (
        control.labels?.length === 0 &&
        !control.getAttribute("aria-label") &&
        !control.getAttribute("aria-labelledby")
      );
    }).length,
    imagesWithoutText: [...document.querySelectorAll("img")].filter(
      (image) => !image.hasAttribute("alt"),
    ).length,
    mainHeadings: document.querySelectorAll("main h1").length,
  }));
  expect(accessibilitySmoke).toEqual({
    unnamedButtons: 0,
    unlabeledFields: 0,
    imagesWithoutText: 0,
    mainHeadings: 1,
  });
});

test("HAB42 completes with adaptive actions and keeps the compact evidence explorer", async ({
  page,
}, testInfo) => {
  await completeMission(page, "HAB42");
  await capture(page, testInfo, "hab42-results");
  await page.getByText(/Explore each habitat period/i).scrollIntoViewIfNeeded();
  const roundThree = page.locator("details.round-explorer-row").nth(2);
  await roundThree.locator("summary").click();
  await expect(roundThree.getByText(/Started N/i)).toBeVisible();
  await page.getByText(/View complete data table/i).click();
  await expect(page.getByRole("columnheader", { name: /Crowding deaths/i })).toBeVisible();
});

test("blocked storage remains playable in portrait, landscape, and fallback habitat", async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      Object.defineProperty(Storage.prototype, method, {
        configurable: true,
        value: () => {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    }
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (String(kind).startsWith("webgl")) return null;
      return original.call(this, kind, ...args);
    } as typeof original;
  });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  await expect(page.getByText(/refresh recovery may be unavailable/i)).toBeVisible();
  await page.getByLabel(/Shared class code/i).fill("K9LAB");
  await page.getByRole("radio", { name: /Stay near 30/i }).check();
  await page.getByRole("button", { name: /Enter the habitat/i }).click();
  await page.getByRole("tab", { name: "Habitat", exact: true }).click();
  await expect(page.getByRole("img", { name: /Habitat board/i })).toBeVisible();
  await expect(page.getByText(/Progress may not survive a refresh/i)).toBeVisible();
  await expect(page.getByLabel(/Habitat QA diagnostics/i)).toHaveCount(0);

  await page.getByRole("tab", { name: "Action", exact: true }).click();
  await page.getByRole("button", { name: /Resolve baseline round 1/i }).click();
  await expect(page.getByRole("heading", { name: /Baseline round 1 review/i })).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByRole("heading", { name: /Baseline round 1 review/i })).toBeVisible();
});

test("malformed saves recover and both cleanup routes remove only app data", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate((key) => {
    localStorage.clear();
    localStorage.setItem(key, "{damaged");
    localStorage.setItem("teacher-unrelated-key", "preserve-me");
  }, MISSION_KEY);
  await page.reload();
  await expect(page.getByText(/Saved progress was damaged/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /Continue mission/i })).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("teacher-unrelated-key")))
    .toBe("preserve-me");

  await completeMission(page, "K9LAB");
  const saved = await page.evaluate(([missionKey, resultKey]) => ({
    mission: localStorage.getItem(missionKey),
    result: localStorage.getItem(resultKey),
  }), [MISSION_KEY, RESULT_KEY]);
  expect(saved.mission).toBeTruthy();
  expect(saved.result).toBeTruthy();

  await page.getByRole("button", { name: /Clear saved result/i }).click();
  await page.getByRole("button", { name: /Confirm clear/i }).click();
  await expect(page.getByLabel(/Shared class code/i)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(([missionKey, resultKey]) => [
        localStorage.getItem(missionKey),
        localStorage.getItem(resultKey),
      ], [MISSION_KEY, RESULT_KEY]),
    )
    .toEqual([null, null]);
  expect(await page.evaluate(() => localStorage.getItem("teacher-unrelated-key"))).toBe(
    "preserve-me",
  );

  await page.evaluate(
    ({ missionKey, resultKey, savedState }) => {
      localStorage.setItem(missionKey, savedState.mission!);
      localStorage.setItem(resultKey, savedState.result!);
    },
    { missionKey: MISSION_KEY, resultKey: RESULT_KEY, savedState: saved },
  );
  await page.reload();
  await page.getByRole("button", { name: /Continue mission/i }).click();
  await page.getByRole("button", { name: /Replay this class season/i }).click();
  await page.reload();
  await page.getByRole("button", { name: /Start over/i }).click();
  await expect
    .poll(() =>
      page.evaluate(([missionKey, resultKey]) => [
        localStorage.getItem(missionKey),
        localStorage.getItem(resultKey),
      ], [MISSION_KEY, RESULT_KEY]),
    )
    .toEqual([null, null]);
  expect(await page.evaluate(() => localStorage.getItem("teacher-unrelated-key"))).toBe(
    "preserve-me",
  );
});

test("same-season replay shows a round-by-round strategy comparison", async ({
  page,
}) => {
  await completeMission(page, "DEER2");
  await page.getByRole("button", { name: /Replay this class season/i }).click();
  await page.getByRole("radio", { name: /Stay near 30/i }).check();
  await page.getByRole("button", { name: /Enter the habitat/i }).click();
  await runBaselines(page);
  await runStewardship(page, [
    "Protect the water source",
    "Restore habitat space",
    "Restore native forage",
    "Protect the water source",
    "Restore habitat space",
    "Restore native forage",
  ]);
  await completeCer(page);

  await expect(
    page.getByRole("heading", { name: /What changed when your strategy changed/i }),
  ).toBeVisible();
  const comparison = page.getByRole("region", {
    name: /What changed when your strategy changed/i,
  });
  await comparison.locator("details.comparison-data-disclosure summary").click();
  await expect(comparison.getByRole("columnheader", { name: /Action effect on K/i })).toBeVisible();
  await expect(comparison.getByRole("row")).toHaveCount(7);
  expect(await comparison.textContent()).not.toMatch(
    /prediction matches|points earned|grade:/i,
  );
});

test("QA controls are opt-in and forced fallback preserves mission state", async ({
  page,
}) => {
  await startMission(page, "DEER2");
  await expect(page.getByLabel(/Habitat QA diagnostics/i)).toHaveCount(0);
  await page.goto("/?qa=habitat");
  await page.getByRole("button", { name: /Continue mission/i }).click();
  const before = await storedMission(page);
  const qaControls = page.getByLabel(/Habitat QA diagnostics/i);
  if (await qaControls.isVisible()) {
    await page.getByRole("button", { name: /Test WebGL fallback/i }).click();
  }
  await expect(page.getByRole("img", { name: /Habitat board/i })).toBeVisible();
  const after = await storedMission(page);
  expect(after?.runId).toBe(before?.runId);
  expect(after?.ecosystem.round).toBe(before?.ecosystem.round);
});
