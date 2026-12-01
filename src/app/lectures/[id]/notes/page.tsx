import { notFound } from "next/navigation";
import { lectures } from "@/data/lectures";
import { getNotesForLecture as getStaticNotes } from "@/data/notes";
import type { Note } from "@/data/notes";
import { getApprovedNotesForLecture } from "@/lib/notes-store";
import type { StoredNote } from "@/lib/notes-store";
import { defaultAvatars } from "@/data/notes";
import NotesPageClient from "@/components/notes/NotesPageClient";

/** Map a Redis StoredNote → the Note interface used by NoteCard */
function storedToNote(s: StoredNote): Note {
  const isEnglish = s.contentLanguage === "en";
  return {
    id: s.id,
    lectureId: s.lectureId,
    heading: isEnglish ? s.heading : (s.translationHeading?.trim() || s.heading),
    headingAr: isEnglish ? (s.translationHeading ?? null) : (s.heading || null),
    contentEn: isEnglish ? s.contentHtml : (s.translationHtml ?? ""),
    contentAr: isEnglish ? (s.translationHtml ?? null) : s.contentHtml,
    authorName: s.authorName,
    authorEmail: s.authorEmail ?? "",
    authorLinkedin: s.authorLinkedin ?? null,
    authorPhoto: null,
    defaultAvatarIndex: s.defaultAvatarIndex,
    approved: true,
    createdAt: s.createdAt,
    translationNote: (s.translationNote as Note["translationNote"]) ?? "none",
  };
}

export default async function NotesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: lectureId } = await params;

  const lecture = lectures.find((l) => l.id === lectureId);
  if (!lecture) {
    notFound();
  }

  // Fetch static notes (sync) + approved Redis notes (async)
  const staticNotes = getStaticNotes(lectureId);

  let redisNotes: Note[] = [];
  try {
    const stored = await getApprovedNotesForLecture(lectureId);
    redisNotes = stored.map(storedToNote);
  } catch (err) {
    console.error("[notes/page] Failed to fetch Redis notes:", err);
    // Graceful fallback: show static notes only
  }

  // Merge and deduplicate (Redis notes won't share IDs with static ones)
  const staticIds = new Set(staticNotes.map((n) => n.id));
  const merged = [
    ...staticNotes,
    ...redisNotes.filter((n) => !staticIds.has(n.id)),
  ];

  // Sort newest first
  merged.sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <NotesPageClient
      lectureId={lectureId}
      lectureTitle={lecture.title}
      lectureDescription={lecture.description}
      lectureTags={lecture.tags}
      notes={merged}
    />
  );
}
