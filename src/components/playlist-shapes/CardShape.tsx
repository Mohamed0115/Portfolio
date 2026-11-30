"use client";

import type { ShapeProps } from "./types";
import { Play } from "lucide-react";

/**
 * CardShape — the default / fallback shape.
 * A stacked-thumbnail card with episode count badge.
 * Does NOT have per-part interaction — clicking falls through
 * to the parent card's onClick which opens the modal at episode 1.
 */
export default function CardShape({ videos }: ShapeProps) {
  const firstVideo = videos[0];
  const hasThumbnail = firstVideo?.thumbnail?.startsWith("http");

  return (
    <div className="w-full h-full flex items-center justify-center">
      {/* Stacked thumbnail */}
      <div className="relative w-full aspect-video max-h-full">
        {/* Stacked card behind */}
        <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-lg bg-bg-secondary border border-border" />
        {/* Main thumbnail */}
        <div className="relative rounded-lg overflow-hidden bg-bg-secondary border border-border h-full">
          {hasThumbnail ? (
            <img
              src={firstVideo.thumbnail}
              alt={firstVideo.title}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div
              className="w-full h-full opacity-20"
              style={{
                background: `linear-gradient(135deg, var(--accent-gradient-from), var(--accent-gradient-to))`,
              }}
            />
          )}
          {/* Play overlay */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-accent/90 flex items-center justify-center shadow-lg">
              <Play size={18} className="text-white ml-0.5" fill="white" />
            </div>
          </div>
          {/* Count badge */}
          <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-medium flex items-center gap-1">
            <Play size={9} fill="white" />
            {videos.length} videos
          </div>
        </div>
      </div>
    </div>
  );
}
