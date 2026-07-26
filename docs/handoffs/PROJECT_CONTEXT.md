# Habitat Balance Lab Project Context

## Purpose and audience

This project is a ninth-grade, iPad-first classroom mission about limiting
resources, carrying capacity, population balance, density effects, and
immigration/emigration. A normal run should fit 15–20 minutes and support a
teacher-led comparison because a shared class code produces a shared event
season.

## Durable product decisions

- The connected mission is briefing, two deterministic baselines, six seeded
  stewardship rounds, guided mini-CER, resilience profile, and replay.
- Baseline K, resources, and limiting factors stay concealed until round 1 is
  resolved. Each baseline resolution enters a persisted review step before the
  next round, preventing double resolution.
- Students improve exactly one base resource by 5 each stewardship round, then
  predict before seeing the event.
- Every mission contains drought, severe storm, good growing season, disease,
  immigration, and emigration exactly once in a code-dependent order.
- Results describe four independent dimensions. There are no points, ranks,
  leaderboards, or single deer-maximization score.
- Habitat foundation is based on how many stewardship rounds have permanent
  base-resource K at least 40. Overall language remains qualitative and follows
  the approved two-Strong/no-more-than-one-needs rule.
- Every resolved round exposes a derived causal record, including the
  counterfactual action effect under the same event. Stored round outcomes and
  the simulation version remain unchanged.
- The mini-CER checks structured consistency, offers one revision or a
  non-punitive finish route, and never auto-grades prose.
- The unstructured sandbox was removed. Replay is the supported comparison path.
- On screens 900 px wide or narrower, the round workspace has explicit Habitat,
  Graph, and Action views. Action is the default while a choice or control is
  required, then becomes Outcome after resolution; desktop keeps the three
  evidence regions visible together.
- The semantic 2D habitat evidence board is the initial and fully supported
  habitat view. It is derived from visual state only and uses local inline SVG.
  Three.js is a student-requested enhancement and a failure returns to the board
  without affecting the mission.
- Round stories and results lead with the causal conclusion and next action.
  Exact accounting, resilience dimensions, full tables, and replay comparison
  remain available through disclosures rather than being removed.
- New mini-CERs begin with baseline round 2. Claim-first evidence cards offer
  only stewardship rounds that visibly support the selected claim; saved valid
  baseline selections remain valid. Derived scaffolds are not persisted.

## Science guardrails

- K is the minimum effective food, water, or habitat-space capacity; ties are
  co-limiting. It is a conditional estimate, not a universal fixed wall.
- Stability means demographic gains and losses balance, not that no births or
  deaths occur.
- Resource events change K but do not instantly force N to equal K.
- Drought and storms are density-independent causes; competition following
  resource loss is density-dependent. Disease deaths scale with N/K.
- Immigration and emigration are separate and change N rather than K.
- Rounds are abstract habitat periods and coefficients are labeled as a
  simplified classroom model.
- No animal-suffering or punitive-collapse animation is used. Free-response
  prose is not automatically graded as scientifically correct.

## Architecture, privacy, and accessibility

- Keep React, TypeScript, and the pure deterministic model. Three.js is lazy,
  optional, procedural, and never authoritative.
- Keep physical-device diagnostics opt-in through `?qa=habitat`. The panel may
  observe FPS/quality and deliberately test visual fallback, but it must stay
  absent from the normal student URL and must never affect simulation outcomes.
- Store only versioned anonymous mission/result state on-device. Never add name,
  email, period, login, analytics, device ID, or transmission without a newly
  approved privacy design.
- Storage failures must never stop play. Mission restore uses semantic
  recomputation, cleanup touches only the two app keys, and local run-ID
  fallbacks never consume the seeded-event stream.
- Maintain 48 px touch targets, 16 px body text, visible focus, semantic
  fieldsets, text-plus-color states, reduced motion, live outcome announcements,
  an exact graph-value table, and a complete non-WebGL path.

## Rejected approaches

- Phaser or a full stack migration: unnecessary for this evidence-centered 2D
  interface and optional habitat visualization.
- Apps Script/Sheets, accounts, multiplayer, or analytics: add classroom risk
  without supporting the current learning goal.
- Predators or a free-edit sandbox: broaden the causal model and weaken the
  focused mission.
- A large animated deer glTF: exceeded the classroom payload budget; procedural
  markers provide sufficient approximate visual feedback.

Reconsider these decisions only after classroom pilot evidence shows a concrete
learning, access, or reliability need and Keyur approves the expanded scope.
