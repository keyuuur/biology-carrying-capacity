# Habitat Balance Lab

An iPad-first, 10–15 minute biology investigation about carrying capacity and limiting factors. Students observe a stable deer population, change one resource, run five deterministic simulation rounds, choose graph evidence, and write a guided CER.

## Classroom flow

1. Predict what a 30-deer population will do under the starting conditions.
2. Run two baseline rounds and reveal the resource-based carrying capacity.
3. Choose one controlled event: food shortage, food restoration, or mild drought.
4. Hold that condition steady through rounds 3–5.
5. Select one graph point before and one after the change.
6. Complete a graph interpretation and CER.
7. Review the anonymous mission report or explore the optional sandbox.

The first required scenario is intentionally deer-only. Predators, scores, student identity, leaderboards, Google Sheets writes, and deployment are not part of v1.

## Run locally

```text
npm install
npm run dev
```

Useful checks:

```text
npm run test
npm run lint
npm run build
```

## Model

- Resource levels are `Low`, `Medium`, and `High`, supporting approximately 20, 30, or 40 deer.
- Carrying capacity is the minimum of food, water, and habitat-space capacity.
- Tied minimum resources are reported as co-limiting.
- Each round moves the population halfway toward capacity, rounded away from zero.
- The model is deterministic and intentionally simplified for causal reasoning.

The numerical TypeScript simulation is the scientific source of truth. The Three.js deer herd is an approximate visual representation of one model per five simulated deer.

## Privacy and saving

The app has no login and collects no student name, period, or score. The result saver is preview-only: it displays structured anonymous data in the results screen but stores and transmits nothing.

For a future teacher-approved Sheets integration, the same result can be flattened into separate `Sessions` and `Rounds` rows. That mapping is visible in the teacher/debug preview but is not sent anywhere.

## Asset credit

`Deer.gltf` is from Quaternius' LowPoly Models collection and is provided under CC0 1.0 Universal. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `public/assets/animals/LICENSE-Quaternius.txt`.
