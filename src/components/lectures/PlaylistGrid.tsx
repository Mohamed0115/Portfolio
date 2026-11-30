"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { Playlist } from "@/data/playlists";
import { resolveShape } from "@/components/playlist-shapes/registry";

interface PlaylistGridProps {
  playlists: Playlist[];
  onOpenPlaylist: (playlist: Playlist, startIndex?: number) => void;
}

/**
 * Renders a grid of playlist cards, each using its resolved shape component.
 * All cards have identical height; shape area is fixed at 180px.
 */
export default function PlaylistGrid({
  playlists,
  onOpenPlaylist,
}: PlaylistGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
      <AnimatePresence mode="popLayout">
        {playlists.map((playlist, idx) => {
          const { component: ShapeComponent } = resolveShape(
            playlist.shape,
            playlist.videos.length
          );

          return (
            <motion.div
              key={playlist.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              className="h-full"
            >
              {/* Whole card is clickable — opens modal at ep. 1 */}
              <div
                onClick={() => onOpenPlaylist(playlist, 0)}
                className="relative rounded-xl bg-bg-card border border-border h-full flex flex-col cursor-pointer card-hover transition-all hover:border-border-hover"
              >
                {/* Coming Soon badge — same style as lecture card badge */}
                {playlist.comingSoon && (
                  <div className="absolute top-3 right-3 z-10 px-2 py-1 rounded-md bg-accent/90 text-white text-xs font-medium">
                    Coming Soon
                  </div>
                )}

                {/* Category label */}
                {playlist.tags[0] && (
                  <div className="px-4 pt-4">
                    <p className="text-[11px] text-accent font-bold uppercase tracking-wider">
                      {playlist.tags[0]}
                    </p>
                  </div>
                )}

                {/* Fixed-height shape area — shapes scale via viewBox */}
                <div className="h-[180px] px-4 py-3 flex items-center">
                  <ShapeComponent
                    videos={playlist.videos}
                    onOpen={(startIndex = 0) =>
                      onOpenPlaylist(playlist, startIndex)
                    }
                  />
                </div>

                {/* Title + description + footer pinned to bottom */}
                <div className="px-4 pb-4 flex flex-col flex-1">
                  <h3 className="text-sm font-semibold text-text-primary font-[family-name:var(--font-poppins)] mb-1">
                    {playlist.title}
                  </h3>
                  <p className="text-xs text-text-secondary line-clamp-2 mb-3">
                    {playlist.description}
                  </p>
                  {/* Footer — pinned to bottom */}
                  <div className="mt-auto flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-text-muted font-medium">
                      {playlist.videos.length} videos
                    </span>
                    {playlist.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 text-[10px] rounded-full bg-bg-primary text-text-muted border border-border"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
