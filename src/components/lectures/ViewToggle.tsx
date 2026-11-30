"use client";

interface ViewToggleProps {
  view: "videos" | "playlists";
  onChange: (view: "videos" | "playlists") => void;
}

/**
 * Segmented toggle: "All Videos" | "Playlists"
 * Styled to match existing site design tokens.
 */
export default function ViewToggle({ view, onChange }: ViewToggleProps) {
  return (
    <div className="inline-flex bg-bg-card border border-border rounded-xl p-1 shrink-0">
      <button
        onClick={() => onChange("videos")}
        className={`relative px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
          view === "videos"
            ? "bg-accent text-white"
            : "text-text-muted hover:text-text-secondary"
        }`}
      >
        All Videos
      </button>
      <button
        onClick={() => onChange("playlists")}
        className={`relative px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
          view === "playlists"
            ? "bg-accent text-white"
            : "text-text-muted hover:text-text-secondary"
        }`}
      >
        Playlists
      </button>
    </div>
  );
}
