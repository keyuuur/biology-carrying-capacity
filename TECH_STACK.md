# Carrying Capacity Tech Stack

## Purpose

This repo should become a browser-based 3D biology simulation game where students adjust ecosystem conditions, run population rounds, observe animal changes, interpret graphs, and write CER conclusions about carrying capacity.

This document is stack and implementation context for Codex. Do not treat it as a finished game design; use it as the baseline for the next planning phase.

## Stack

- Runtime: `Vite + React + TypeScript`
- 3D rendering: direct `three` usage, not React Three Fiber for the first version
- UI layer: React DOM HUD over a Three.js canvas
- Asset format: `glTF` first for runtime animal models
- Simulation model: deterministic TypeScript functions first, with seeded randomness only if needed later
- Data storage in v1: local TypeScript objects plus browser local storage for draft saves if needed
- Classroom logging: schema-now, fake-saver-first, Apps Script endpoint later
- Deployment target: GitHub repo plus Vercel after the first playable slice works locally

Use direct Three.js because the game needs a visual ecosystem with animated animals, but the actual learning engine should be plain TypeScript simulation logic that can be tested independently from rendering.

## Source Assets

Primary animal pack:

- Source zip: `Ultimate Animated Animals - July 2021-20260708T004836Z-3-001.zip`
- License: CC0 1.0 Universal
- Creator credit: Quaternius
- Runtime format to use first: files under `glTF/`
- Animals available: `Alpaca`, `Bull`, `Cow`, `Deer`, `Donkey`, `Fox`, `Horse`, `Horse_White`, `Husky`, `ShibaInu`, `Stag`, `Wolf`

Common animations:

- `Idle`
- `Idle_2`
- `Walk`
- `Gallop`
- `Gallop_Jump`
- `Eating`
- hit reaction animations
- death animation
- animal-specific attack animations

For this game, start with these animals:

- `Deer` as the primary herbivore population
- `Wolf` as the predator population

Optional later additions:

- `Fox` as a smaller predator or competitor
- `Cow` as a classroom-friendly grazing comparison

Do not use OBJ assets for gameplay runtime unless there is a specific debugging reason. OBJ is useful for static inspection but does not preserve the animated workflow as cleanly as glTF.

Do not commit the entire original zip into the repo. Copy only the selected runtime assets into the project, and include the license text or a short attribution note in the repo.

## Expected Project Shape

Use this shape unless the next planning phase chooses a more specific layout:

```text
/
  public/
    assets/
      animals/
        deer/
        wolf/
      environment/
  src/
    app/
      App.tsx
      game.css
    game/
      createScene.ts
      gameLoop.ts
      input.ts
      camera.ts
    animals/
      animalCatalog.ts
      animalLoader.ts
      animationController.ts
      populationVisuals.ts
    simulation/
      ecosystemState.ts
      carryingCapacityModel.ts
      roundRunner.ts
      graphSeries.ts
    learning/
      prompts.ts
      cerScaffold.ts
      resultSchema.ts
      feedbackRules.ts
    ui/
      Hud.tsx
      ControlsPanel.tsx
      PopulationGraph.tsx
      RoundSummary.tsx
      ResultsPanel.tsx
```

## Runtime Responsibilities

Three.js owns:

- renderer, scene, camera, lighting, and resize handling
- loading glTF animal assets
- animation mixers and per-animal animation state
- visual population markers or duplicated animal instances
- habitat display that changes in response to resource settings

React owns:

- resource controls
- simulation round controls
- population graph
- scenario prompts
- CER response fields
- result and export preview

Simulation logic owns:

- population numbers
- food/water/shelter levels
- carrying capacity calculation
- birth/death or growth changes per round
- graph time-series generation

Keep the simulation independent from Three.js. The model should be testable without a canvas.

## Data Conventions

Start with a small, explicit simulation state:

```ts
type EcosystemState = {
  round: number;
  resources: {
    food: number;
    water: number;
    shelter: number;
  };
  populations: {
    deer: number;
    wolves: number;
  };
};

type RoundResult = {
  round: number;
  carryingCapacity: number;
  deerBefore: number;
  deerAfter: number;
  wolvesBefore: number;
  wolvesAfter: number;
  limitingFactors: string[];
};
```

Student progress should be recordable as structured data:

```ts
type CarryingCapacityResult = {
  sessionId: string;
  studentName?: string;
  scenarioId: string;
  startingState: EcosystemState;
  rounds: RoundResult[];
  graphInterpretation: string;
  claimEvidenceReasoning: {
    claim: string;
    evidence: string[];
    reasoning: string;
  };
};
```

Use a simple model first. The goal is for students to see that populations stabilize, overshoot, or decline when limiting factors change.

## First Playable Slice

Build only this first:

- One fenced habitat scene
- Deer and wolf visuals
- Controls for food, water, and shelter
- A `Run Round` button
- A line graph showing deer population across rounds
- Deer visually idle, walk, and eat
- Wolves visually idle and walk
- Student writes one graph interpretation and one CER response

The first slice is successful when students can change resources, run multiple rounds, see a graph change, and explain the relationship between limiting factors and population size.

## Browser Verification

Every implementation pass should verify:

- App starts locally with Vite
- Page returns HTTP 200
- Three.js canvas renders nonblank
- Deer and wolf glTF models load
- `Idle`, `Walk`, and `Eating` animations can play for deer
- At least `Idle` and `Walk` animations can play for wolf
- Resource controls update simulation state
- `Run Round` changes population data
- Graph updates after each round
- HUD and graph remain readable on laptop and small tablet widths
- Result object can be inspected without a real Google Sheets endpoint

## Out Of Scope For First Build

- Physical science content
- Lab safety content
- Human-body or homeostasis content
- Full predator-prey AI
- Complex genetics
- Multiplayer
- Real Google Sheets writes
- Large open-world exploration
- Punitive animal death visuals as the main feedback mechanic

