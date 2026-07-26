# Habitat Balance Lab

Habitat Balance Lab is an anonymous, iPad-first biology mission for ninth-grade
students. In about 15–20 minutes, students connect limiting resources, changing
carrying capacity, births, deaths, and migration across one shared class season.

## Student flow

`Briefing → 2 baseline rounds → 6 stewardship rounds → mini-CER → resilience profile → replay`

Students enter a 4–6-character class code, predict a stable 30-deer baseline,
then complete two deterministic rounds with a persisted review after each one.
K, resource values, and the limiting factor remain concealed until round 1 is
resolved. In rounds 3–8 they inspect N and K,
choose one permanent resource improvement, predict the population response,
commit both choices, reveal a seeded event, and review the causal accounting.
Every valid class code includes all six events exactly once in a stable order.

The results screen shows N and K, a round timeline, a guided mini-CER, and four
independent resilience dimensions. It does not award points, ranks, or a
“maximize deer” score.

The mini-CER includes a non-punitive structured evidence check. Students may
revise once or finish with their current response; the prose is never graded by
the app. Reports include the selected evidence and full round accounting, with a
manual select-text fallback when clipboard access is unavailable.

## Run and verify locally

```text
npm install
npm run dev
npm run test
npm run test:e2e
npm run lint
npm run build
```

For a teacher/device performance check, append `?qa=habitat` to the local URL.
This opt-in panel reports approximate FPS and quality mode and can deliberately
test the 2D habitat-board fallback. It is absent from the normal student URL and
does not alter the simulation. Follow `docs/CLASSROOM_PILOT_PROTOCOL.md` rather
than treating desktop results as real-iPad evidence.

## Simplified classroom model

- Initial base capacities are food 30, water 40, and habitat space 40.
- Effective capacity is the base plus a decaying seasonal modifier, clamped to
  10–50; K is the minimum effective resource capacity.
- All resources tied at the minimum are co-limiting.
- Births are `roundHalfUp(0.30 × N)`.
- Baseline deaths are `roundHalfUp((0.05 × N) + (0.25 × N² / K))`.
- Disease adds density-dependent deaths. Immigration and emigration change N,
  not K.
- Rounds are abstract habitat periods, not literal years.

The numerical TypeScript model and graph are authoritative. The optional
Three.js habitat uses at most ten procedural deer markers and never calculates
an outcome. The local 2D habitat board is shown first; WebGL, reduced-data, or
performance constraints keep students on that fully supported board without
changing results.

## Seeded events and privacy

Class codes normalize to uppercase `A–Z` and `2–9`; spaces and hyphens are
ignored. The code and simulation version seed a fixed six-event shuffle. Timing,
animation, actions, reloads, and device performance do not consume this random
stream.

Progress and the most recent result stay in versioned `localStorage`. The app
stores no name, email, class period, analytics ID, login, or device identifier,
and sends no result to a server. A random run ID exists only on the device.
Blocked storage leaves the mission playable in memory and shows a persistent
refresh-recovery warning. Saved missions are recomputed before they are trusted,
and cleanup targets only this app's two keys.

## Project boundaries

React and TypeScript own the mission and model. Three.js is optional visual
feedback. There is no Phaser migration, backend, multiplayer, leaderboard,
Google Sheets write, predator population, or free-edit sandbox in this version.
No deployment or public preview is implied by a successful local build.

See `docs/handoffs/PROJECT_CONTEXT.md` for durable decisions and
`docs/handoffs/CURRENT_STATUS.md` for the latest verified implementation state.
