// ═══════════════════════════════════════════
// Shape Registry
// ═══════════════════════════════════════════
//
// To add a new shape:
//   1. Create a component in this folder (e.g. GearsShape.tsx)
//   2. Optionally export `maxItems` from that file
//   3. Import it here and add an entry to `shapeRegistry`
//
// That's it — no other files need to change.
// ═══════════════════════════════════════════

import type { ShapeRegistryEntry } from "./types";

import CardShape from "./CardShape";
import SpecimenShape, {
  maxItems as specimenMax,
} from "./SpecimenShape";
import ChainShape, {
  maxItems as chainMax,
} from "./ChainShape";

/** The key used when no shape matches or the playlist exceeds the shape's maxItems */
const DEFAULT_SHAPE_KEY = "card";

const shapeRegistry: Record<string, ShapeRegistryEntry> = {
  card: { component: CardShape },
  specimen: { component: SpecimenShape, maxItems: specimenMax },
  chain: { component: ChainShape, maxItems: chainMax },
};

/**
 * Resolve which shape component to use for a given playlist.
 * Falls back to the default shape (CardShape) if:
 *   - `shapeKey` is undefined or empty
 *   - `shapeKey` is not in the registry
 *   - the playlist's video count exceeds that shape's declared `maxItems`
 */
export function resolveShape(
  shapeKey: string | undefined,
  videoCount: number
): ShapeRegistryEntry {
  if (!shapeKey || !(shapeKey in shapeRegistry)) {
    return shapeRegistry[DEFAULT_SHAPE_KEY];
  }

  const entry = shapeRegistry[shapeKey];
  if (entry.maxItems !== undefined && videoCount > entry.maxItems) {
    return shapeRegistry[DEFAULT_SHAPE_KEY];
  }

  return entry;
}
