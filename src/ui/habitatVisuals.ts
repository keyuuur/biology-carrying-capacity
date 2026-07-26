const DEER_PER_MARKER = 5;
const MAX_DEER_MARKERS = 10;

export { DEER_PER_MARKER, MAX_DEER_MARKERS };

export function habitatMarkerCount(population: number) {
  const safePopulation = Number.isFinite(population) ? Math.max(0, population) : 0;
  return Math.min(MAX_DEER_MARKERS, Math.ceil(safePopulation / DEER_PER_MARKER));
}
