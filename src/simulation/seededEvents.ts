import { CANONICAL_EVENT_ORDER } from "./catalogs";
import type { EventId, SeedDescriptor } from "./types";

export const RNG_ALGORITHM_VERSION = "mulberry32-v1" as const;
export const SIMULATION_VERSION = "2.0.0";

export function normalizeClassCode(input: string): string | null {
  const normalized = input.toUpperCase().replace(/[ -]/g, "");
  return /^[A-Z2-9]{4,6}$/.test(normalized) ? normalized : null;
}

export function fnv1a32(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeedDescriptor(classCode: string): SeedDescriptor {
  const normalized = normalizeClassCode(classCode);
  if (!normalized)
    throw new RangeError("Class code must contain 4–6 letters or digits 2–9.");

  return {
    classCode: normalized,
    seed: fnv1a32(`${SIMULATION_VERSION}|${normalized}`),
    rngAlgorithmVersion: RNG_ALGORITHM_VERSION,
  };
}

export function createEventOrder(seed: number): EventId[] {
  const events = [...CANONICAL_EVENT_ORDER];
  const random = mulberry32(seed);
  for (let index = events.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [events[index], events[swapIndex]] = [events[swapIndex], events[index]];
  }
  return events;
}

export function createSeededEventOrder(classCode: string): {
  descriptor: SeedDescriptor;
  events: EventId[];
} {
  const descriptor = createSeedDescriptor(classCode);
  return { descriptor, events: createEventOrder(descriptor.seed) };
}
