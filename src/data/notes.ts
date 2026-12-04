// ═══════════════════════════════════════════
// Notes Data Model & Static Notes Store
// ═══════════════════════════════════════════

/** @deprecated Use HTML strings instead. Kept for backward compatibility. */
export interface ContentBlock {
  type: "text" | "image" | "video";
  content?: string;
  url?: string;
  caption?: string;
}

export interface Note {
  id: string;
  lectureId: string;
  heading: string;
  /** Optional Arabic heading (used when switching to Arabic on bilingual notes) */
  headingAr?: string | null;
  /** HTML string — rich content (English version) */
  contentEn: string;
  /** HTML string — rich content (Arabic version), null if not yet translated */
  contentAr: string | null;
  authorName: string;
  authorEmail: string;
  authorLinkedin: string | null;
  authorPhoto: string | null;
  defaultAvatarIndex: number;
  approved: boolean;
  createdAt: string;
  translationNote: "owner-will-translate" | "self-translated" | "none";
}

export const defaultAvatars = [
  { id: 0, name: "Scholar", emoji: "🎓" },
  { id: 1, name: "Engineer", emoji: "⚙️" },
  { id: 2, name: "Scientist", emoji: "🔬" },
  { id: 3, name: "Developer", emoji: "💻" },
  { id: 4, name: "Student", emoji: "📚" },
  { id: 5, name: "Mentor", emoji: "🧭" },
];

// ─── Static Notes (optional, merged with approved Redis notes) ───

export const notesData: Record<string, Note[]> = {};

// ─── Helper Functions ───────────────────────────────────

export function getNotesForLecture(lectureId: string): Note[] {
  return (notesData[lectureId] || []).filter((note) => note.approved);
}

export function getLectureHasNotes(lectureId: string): boolean {
  return getNotesForLecture(lectureId).length > 0;
}

export function getNoteById(
  lectureId: string,
  noteId: string
): Note | undefined {
  return getNotesForLecture(lectureId).find((n) => n.id === noteId);
}
