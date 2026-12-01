"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Play, StickyNote } from "lucide-react";
import Link from "next/link";
import type { Playlist } from "@/data/playlists";
import { getNotesForLecture } from "@/data/notes";

interface PlaylistModalProps {
  playlist: Playlist | null;
  startIndex?: number;
  onClose: () => void;
  redisCounts?: Record<string, number>;
}

export default function PlaylistModal({
  playlist,
  startIndex = 0,
  onClose,
  redisCounts = {},
}: PlaylistModalProps) {
  const bodyRef = useRef<HTMLDivElement>(null);

  // Scroll the selected episode into view when the modal opens
  useEffect(() => {
    if (playlist && startIndex > 0 && bodyRef.current) {
      requestAnimationFrame(() => {
        const el = bodyRef.current?.querySelector(
          `[data-episode="${startIndex}"]`
        );
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    }
  }, [playlist, startIndex]);

  return (
    <AnimatePresence>
      {playlist && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div
              className="bg-bg-card border border-border rounded-2xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden pointer-events-auto shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-text-primary font-[family-name:var(--font-poppins)] truncate">
                    {playlist.title}
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    {playlist.videos.length}{" "}
                    {playlist.videos.length === 1 ? "video" : "videos"}
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-primary transition-colors shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Episode list */}
              <div ref={bodyRef} className="overflow-y-auto flex-1 py-1">
                {playlist.videos.map((video, i) => {
                  const isSelected = i === startIndex;
                  const noteCount =
                    getNotesForLecture(video.id).length +
                    (redisCounts[video.id] ?? 0);
                  const hasNotes = noteCount > 0;

                  return (
                    <div
                      key={video.id}
                      data-episode={i}
                      className={`flex items-center gap-3 px-5 py-3 transition-colors group ${
                        isSelected
                          ? "bg-accent-subtle"
                          : "hover:bg-bg-secondary"
                      }`}
                    >
                      {/* Episode link — covers number + title + play icon */}
                      <Link
                        href={`/lectures/${video.id}`}
                        className="flex items-center gap-3 flex-1 min-w-0"
                        onClick={onClose}
                      >
                        {/* Episode number */}
                        <span
                          className={`w-6 h-6 rounded-md text-[11px] font-medium flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? "bg-accent text-white border border-accent"
                              : "bg-bg-secondary border border-border text-text-muted group-hover:bg-accent group-hover:border-accent group-hover:text-white"
                          }`}
                        >
                          {i + 1}
                        </span>

                        {/* Title + duration */}
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm truncate transition-colors ${
                              isSelected
                                ? "text-accent font-medium"
                                : "text-text-primary group-hover:text-accent"
                            }`}
                          >
                            {video.title}
                          </p>
                          <p className="text-[11px] text-text-muted">
                            {video.duration}
                          </p>
                        </div>
                      </Link>

                      {/* Notes icon button — sibling, not nested in Link */}
                      <Link
                        href={`/lectures/${video.id}/notes`}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={
                          hasNotes
                            ? `${noteCount} ${noteCount === 1 ? "note" : "notes"}`
                            : "Add the first note"
                        }
                        className={`shrink-0 flex items-center gap-1 p-2 min-w-[40px] min-h-[40px] justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                          hasNotes
                            ? "text-accent hover:bg-accent/10"
                            : "text-text-muted hover:text-accent hover:bg-bg-primary"
                        }`}
                      >
                        <StickyNote size={14} />
                        {hasNotes && (
                          <span className="text-[11px] font-medium">
                            {noteCount}
                          </span>
                        )}
                      </Link>

                      {/* Play icon */}
                      <Link
                        href={`/lectures/${video.id}`}
                        className="shrink-0"
                        onClick={onClose}
                        aria-label={`Play ${video.title}`}
                        tabIndex={-1}
                      >
                        <Play
                          size={14}
                          className={`transition-colors ${
                            isSelected
                              ? "text-accent"
                              : "text-text-muted group-hover:text-accent"
                          }`}
                        />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
