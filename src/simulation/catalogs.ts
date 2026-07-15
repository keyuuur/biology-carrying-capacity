import type {
  EventClassification,
  EventId,
  ResourceKey,
  StewardshipActionId,
} from "./types";

export interface StewardshipAction {
  id: StewardshipActionId;
  title: string;
  description: string;
  tradeoff: string;
  resource: ResourceKey;
}

export const STEWARDSHIP_ACTIONS: Readonly<
  Record<StewardshipActionId, StewardshipAction>
> = {
  "restore-food": {
    id: "restore-food",
    title: "Restore native forage",
    description: "Permanently add 5 to the habitat's base food capacity.",
    tradeoff: "Water and habitat space receive no improvement this round.",
    resource: "food",
  },
  "protect-water": {
    id: "protect-water",
    title: "Protect the water source",
    description: "Permanently add 5 to the habitat's base water capacity.",
    tradeoff: "Food and habitat space receive no improvement this round.",
    resource: "water",
  },
  "restore-space": {
    id: "restore-space",
    title: "Restore habitat space",
    description: "Permanently add 5 to the habitat's base space capacity.",
    tradeoff: "Food and water receive no improvement this round.",
    resource: "space",
  },
};

export const STEWARDSHIP_ACTION_LIST = Object.values(STEWARDSHIP_ACTIONS);

export interface HabitatEvent {
  id: EventId;
  dieFace: number;
  title: string;
  classification: EventClassification;
  classificationLabel: string;
  description: string;
  effectLabel: string;
  favorable?: boolean;
}

export const HABITAT_EVENTS: Readonly<Record<EventId, HabitatEvent>> = {
  drought: {
    id: "drought",
    dieFace: 1,
    title: "Drought",
    classification: "abiotic-density-independent",
    classificationLabel: "Abiotic • density-independent",
    description: "A dry season reduces the water available in the habitat.",
    effectLabel: "Water receives a −15 lingering modifier.",
  },
  "severe-storm": {
    id: "severe-storm",
    dieFace: 2,
    title: "Severe storm",
    classification: "abiotic-density-independent",
    classificationLabel: "Abiotic • density-independent",
    description: "Storm damage temporarily reduces usable habitat space.",
    effectLabel: "Habitat space receives a −15 lingering modifier.",
  },
  "good-growing-season": {
    id: "good-growing-season",
    dieFace: 3,
    title: "Good growing season",
    classification: "abiotic-density-independent",
    classificationLabel: "Abiotic • density-independent • favorable",
    description: "Favorable weather increases the available forage.",
    effectLabel: "Food receives a +10 lingering modifier.",
    favorable: true,
  },
  disease: {
    id: "disease",
    dieFace: 4,
    title: "Contagious disease",
    classification: "biotic-density-dependent",
    classificationLabel: "Biotic • density-dependent",
    description: "Disease spreads more strongly when deer are crowded.",
    effectLabel:
      "Additional deaths scale with crowding relative to carrying capacity.",
  },
  immigration: {
    id: "immigration",
    dieFace: 5,
    title: "Neighboring herd arrives",
    classification: "population-movement",
    classificationLabel: "Population movement • immigration",
    description: "Five deer enter from a neighboring habitat.",
    effectLabel: "Immigration adds 5 deer without changing K.",
    favorable: true,
  },
  emigration: {
    id: "emigration",
    dieFace: 6,
    title: "Corridor dispersal",
    classification: "population-movement",
    classificationLabel: "Population movement • emigration",
    description: "Five deer leave through a connected wildlife corridor.",
    effectLabel: "Emigration removes up to 5 deer without changing K.",
  },
};

export const CANONICAL_EVENT_ORDER: readonly EventId[] = [
  "drought",
  "severe-storm",
  "good-growing-season",
  "disease",
  "immigration",
  "emigration",
];
