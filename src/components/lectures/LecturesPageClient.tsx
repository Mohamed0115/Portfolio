"use client";

import { useState, useMemo, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { lectures } from "@/data/lectures";
import { playlists } from "@/data/playlists";
import LectureCard from "@/components/lectures/LectureCard";
import VideoModal from "@/components/lectures/VideoModal";
import PlaylistGrid from "@/components/lectures/PlaylistGrid";
import PlaylistModal from "@/components/lectures/PlaylistModal";
import ViewToggle from "@/components/lectures/ViewToggle";
import type { Lecture } from "@/data/lectures";
import type { Playlist } from "@/data/playlists";

interface LecturesPageClientProps {
  redisCounts: Record<string, number>;
}

export default function LecturesPageClient({
  redisCounts,
}: LecturesPageClientProps) {
  const [view, setView] = useState<"videos" | "playlists">("videos");
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [selectedLecture, setSelectedLecture] = useState<Lecture | null>(null);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(
    null
  );
  const [selectedEpisodeIndex, setSelectedEpisodeIndex] = useState(0);

  // ─── Collect all unique tags from BOTH lectures and playlists ───
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    lectures.forEach((l) => l.tags.forEach((t) => tagSet.add(t)));
    playlists.forEach((p) => p.tags.forEach((t) => tagSet.add(t)));
    return Array.from(tagSet).sort();
  }, []);

  // ─── Filtered data ───
  const filteredLectures = useMemo(() => {
    if (activeTags.length === 0) return lectures;
    return lectures.filter((lecture) =>
      activeTags.some((tag) => lecture.tags.includes(tag))
    );
  }, [activeTags]);

  const filteredPlaylists = useMemo(() => {
    if (activeTags.length === 0) return playlists;
    return playlists.filter((playlist) =>
      activeTags.some((tag) => playlist.tags.includes(tag))
    );
  }, [activeTags]);

  const handleTagToggle = (tag: string) => {
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleOpenPlaylist = useCallback(
    (playlist: Playlist, startIndex = 0) => {
      setSelectedPlaylist(playlist);
      setSelectedEpisodeIndex(startIndex);
    },
    []
  );

  const handleClosePlaylist = useCallback(() => {
    setSelectedPlaylist(null);
    setSelectedEpisodeIndex(0);
  }, []);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="bg-bg-secondary border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <p className="text-accent text-sm font-semibold uppercase tracking-wider mb-2">
            Knowledge Sharing
          </p>
          {/* Title row with inline toggle */}
          <div className="flex flex-wrap items-end justify-between gap-4 mb-3">
            <h1 className="text-3xl md:text-4xl font-bold font-[family-name:var(--font-poppins)] text-text-primary">
              Video <span className="text-gradient">Lectures</span>
            </h1>
            <ViewToggle view={view} onChange={setView} />
          </div>
          <p className="text-text-secondary max-w-2xl">
            Technical tutorials and walkthroughs covering robotics, mechanical
            design, IoT, and software engineering.
          </p>
        </div>
      </div>

      {/* Filters + Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tag Filters — shared by both views */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setActiveTags([])}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTags.length === 0
                ? "bg-accent text-white"
                : "bg-bg-card text-text-secondary border border-border hover:border-accent hover:text-accent"
            }`}
          >
            All
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => handleTagToggle(tag)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTags.includes(tag)
                  ? "bg-accent text-white"
                  : "bg-bg-card text-text-secondary border border-border hover:border-accent hover:text-accent"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* ─── All Videos view ─── */}
        {view === "videos" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence mode="popLayout">
                {filteredLectures.map((lecture, idx) => (
                  <LectureCard
                    key={lecture.id}
                    lecture={lecture}
                    index={idx}
                    onPlay={setSelectedLecture}
                    extraNoteCount={redisCounts[lecture.id] ?? 0}
                  />
                ))}
              </AnimatePresence>
            </div>

            {filteredLectures.length === 0 && (
              <div className="text-center py-20">
                <p className="text-text-muted text-lg">
                  No lectures match the selected filters.
                </p>
                <button
                  onClick={() => setActiveTags([])}
                  className="mt-4 text-accent hover:text-accent-hover transition-colors text-sm font-medium"
                >
                  Show all lectures
                </button>
              </div>
            )}
          </>
        )}

        {/* ─── Playlists view ─── */}
        {view === "playlists" && (
          <>
            <PlaylistGrid
              playlists={filteredPlaylists}
              onOpenPlaylist={handleOpenPlaylist}
            />

            {filteredPlaylists.length === 0 && (
              <div className="text-center py-20">
                <p className="text-text-muted text-lg">
                  No playlists match the selected filters.
                </p>
                <button
                  onClick={() => setActiveTags([])}
                  className="mt-4 text-accent hover:text-accent-hover transition-colors text-sm font-medium"
                >
                  Show all playlists
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Video Modal (single-lecture player) */}
      <VideoModal
        lecture={selectedLecture}
        onClose={() => setSelectedLecture(null)}
      />

      {/* Playlist Modal (episode list) */}
      <PlaylistModal
        playlist={selectedPlaylist}
        startIndex={selectedEpisodeIndex}
        onClose={handleClosePlaylist}
        redisCounts={redisCounts}
      />
    </div>
  );
}

