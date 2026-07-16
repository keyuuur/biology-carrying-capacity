# Habitat Balance Lab Technical Contract

## Current stack

- Vite, React 19, and TypeScript 6
- Pure TypeScript simulation and seeded-event engine
- React DOM for the complete student workflow and accessibility semantics
- Direct Three.js in a lazy optional chunk for derived habitat visuals
- Vitest for domain, state, persistence, and result tests
- Browser `localStorage` for anonymous on-device progress and the latest result

No backend, account system, analytics, Google Sheets, Phaser, or deployment
platform is part of the current application.

## Ownership boundaries

The simulation layer owns resources, K, limiting factors, demographics, seeded
events, modifier decay, action effects, prediction labels, and immutable round
outcomes. Its central operation is pure `resolveRound(state, decision, event)`.

React owns mission phases, the locked choose/commit/reveal/resolve sequence,
graph and exact-value evidence, mini-CER, resilience profile, replay, and
versioned persistence.

Three.js consumes only derived population and resource levels. It may render up
to ten approximate deer markers, pause, reduce quality, or fail completely
without changing the numerical mission.

## Versions and storage

- Simulation schema: `2.0.0`
- Result schema: `2.0.0`
- Seed algorithm: FNV-1a over `2.0.0|CLASSCODE`
- PRNG: `mulberry32-v1`
- In-progress key: `habitat-balance:mission:v2`
- Latest-result key: `habitat-balance:result:v2`

Persist only anonymous mission state. Never add student identity, email, class
period, analytics identifiers, or device identifiers without a separately
approved privacy and data-flow change.

## Performance budgets

- Initial mission JavaScript: at most 150 KB gzip
- Lazy Three.js habitat JavaScript: at most 180 KB gzip
- Total lazy habitat payload: at most 1 MB
- Maximum visible deer markers: 10
- Sustained performance below 30 FPS activates low-quality rendering

The opt-in `?qa=habitat` device-check mode exposes measured FPS, current quality
mode, a forced low-quality check, and a WebGL context-loss check. It is not shown
at the normal student URL and cannot change the numerical mission.

The previous 3.29 MB glTF deer model was replaced by procedural geometry. Do not
reintroduce a large animal asset without measuring transfer, decode, memory, and
target-iPad performance.

## Verification contract

Run tests, lint, and production build for source changes. UI changes additionally
require real-browser checks in iPad portrait and landscape, a WebGL-disabled or
forced-fallback run, refresh/resume verification, keyboard/focus review, exact
graph-value review, and screenshots in the ignored test-artifact folder.

Deployment, push, public preview, or external data transmission always remains a
separate authorization gate.
