# Habitat Balance Lab Current Status

Last updated: 2026-07-26

## Current posture

- Branch: `codex/habitat-stewardship-overhaul`
- Latest release content: `0368ff4 feat: clarify habitat mission workflow`;
  this handoff is committed immediately after it on the same GitHub branch.
- Implementation gate: the functional-clarity pass is implemented and locally
  verified; physical iPad pilot remains the next gate before visual polish
- GitHub release: commit `0368ff4 feat: clarify habitat mission workflow` was
  pushed to `origin/codex/habitat-stewardship-overhaul` on 2026-07-26.
- External state: GitHub is the only configured external target. The repository
  has no Apps Script, CLASP, Vercel, or other deployment configuration, so no
  separate app/deployment push exists. No public preview, classroom deployment,
  or student-data transmission is configured.

## Directly verified

- On 2026-07-26, current unit suite: 68 tests in 9 files passed.
- Current Playwright suite: 6 Chromium tests passed. It completes DEER2,
  HAB42, and K9LAB missions and covers refresh/resume, blocked storage,
  clipboard fallback, cleanup, same-season replay, portrait/landscape,
  compact evidence disclosures, and the opt-in 3D fallback path.
- Functional-clarity behavior is verified: action-first small-screen tabs,
  semantic board-first habitat visualization, explicit 3D request/fallback,
  concise round stories, expandable exact records, compact results exploration,
  and claim-filtered mini-CER evidence choices with round 2 defaulted.
- Replacement briefing, action, outcome, mini-CER, and results PNGs are in the
  ignored `test-artifacts/playwright/` folder. They are intentionally local and
  excluded from Git.
- Committed Playwright coverage includes a complete golden mission, both
  persisted refresh checkpoints, missing `randomUUID`, blocked storage,
  clipboard success and rejection, malformed-save recovery, both cleanup
  routes, same-season replay comparison, portrait/landscape, hidden QA
  controls, forced fallback, and a basic accessibility smoke check.
- On 2026-07-26, lint and production build passed.
- Enforced build budgets passed: initial JavaScript 81,391/153,600 bytes
  gzip; lazy habitat JavaScript 134,019/184,320 bytes gzip; total lazy
  habitat payload 532,717/1,048,576 bytes.
- On 2026-07-26, the 6-test Chromium suite completed `DEER2`, `HAB42`, and
  `K9LAB` through all eight rounds, the mini-CER,
  results, report-copy path, and anonymous-state assertions in a real Chromium
  browser. All golden event orders, baseline invariants, disease deaths,
  immigration, and emigration accounting matched.
- Fifteen required PNGs are saved in ignored `output/playwright/`, plus one
  same-season replay-comparison screenshot. Three additional ignored PNGs record
  the standard/fallback habitat QA states and the verified post-cleanup briefing.
- `K9LAB` verified 768×1024 portrait fallback with WebGL disabled, refresh after
  commit and before reveal, resume without reroll, rotation to 1024×768,
  completion, and a full same-code replay with five changed actions.
- A clean reduced-motion/3D smoke run had zero console errors, kept heading
  focus on phase/round change, and exposed the exact-value graph table.
- The opt-in `?qa=habitat` panel was verified in real Chromium at 1024×768. It
  remained absent from the normal URL, reported live FPS, exposed standard/low
  quality, deliberately activated low-quality rendering, and switched from the
  3D habitat to the equivalent simple habitat after a forced WebGL context loss.
  N, resources, round state, graph, and controls remained unchanged; the browser
  reported zero console errors or warnings.
- A complete `K9LAB` browser run verified both shared-iPad cleanup routes after
  correcting pristine-briefing persistence: **Confirm clear → refresh** and
  **Replay → refresh → Start over → refresh** each left both app storage keys
  absent and did not show **Continue mission**. The run had zero console errors
  or warnings.
- Final swarm reviews passed after correcting resolved-round evidence,
  claim-to-evidence validation, committed-choice visibility, replay comparison,
  student wording, and structural storage validation.
- The continuation release-readiness swarm approved the physical pilot package,
  opt-in diagnostics, honest offline boundary, clean fallback evidence, and both
  corrected shared-iPad cleanup routes with no remaining local release blocker.

## Implemented behavior

- Versioned class-code seed, six-event shuffle, actions, exact demographic
  accounting, modifier decay, resilience indicators, and guided mini-CER.
- Eight-round choose/commit/reveal/resolve workflow with N/K graph, exact values,
  causal outcomes, anonymous persistence, corruption handling, resume, report
  copy, clear, replay, and same-season comparison.
- Persisted baseline review, counterfactual causal ledger, semantic save
  validation, storage and run-ID fallbacks, reducer-level max-resource guards,
  structured CER feedback/recheck, expanded anonymous reports, manual clipboard
  selection, and per-round replay comparison.
- Procedural optional habitat capped at ten markers with hidden/offscreen pause,
  reduced-motion behavior, performance downgrade, and informative fallback.
- Landscape, portrait, and below-800 px evidence-tab layouts with 48 px controls,
  visible focus, live outcome text, and text-plus-color status.
- At 900 px and below, explicit Habitat, Graph, and Action/Outcome tabs make the
  next required decision the default view. The 2D evidence board is immediate;
  3D is optional and non-authoritative. Results and causal records are
  compact-first with exact data available on demand.

## Remaining physical pilot checks

These are not verified by desktop emulation and remain classroom-pilot gates:

1. Real Mobile Safari on the oldest supported school iPad.
2. Touch keyboard, background/resume, rotation, and WebGL loss on that device.
3. 10 Mbps load timing, 20-minute thermal stability, and median habitat FPS.
4. Teacher-confirmed 15–20-minute pacing and mini-CER fit with actual students.
5. Offline-after-first-load behavior in the school’s real delivery environment.

Use `docs/CLASSROOM_PILOT_PROTOCOL.md` for the exact device, network,
performance, recovery, privacy, and pacing procedure. Record observations in a
copy of `docs/PILOT_RESULTS_TEMPLATE.md`. The protocol separates an
already-loaded offline mission from an offline reload because the application
does not currently install a service worker; neither outcome should be inferred
from desktop emulation.

Do not push, deploy, publish, add identity/data collection, or describe an
emulated check as real Mobile Safari verification without separate approval.
