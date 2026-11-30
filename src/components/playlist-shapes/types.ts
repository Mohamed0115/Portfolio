// ═══════════════════════════════════════════
// Shape Types — shared interface for all shapes
// ═══════════════════════════════════════════

import type { PlaylistVideo } from "@/data/playlists";

export interface ShapeProps {
  videos: PlaylistVideo[];
  /** Called when a shape part is clicked. `startIndex` identifies which episode (0-based). */
  onOpen: (startIndex?: number) => void;
}

export interface ShapeRegistryEntry {
  component: React.ComponentType<ShapeProps>;
  /** If the playlist's video count exceeds this, the resolution logic falls back to the default shape. Leave undefined for unlimited. */
  maxItems?: number;
}
