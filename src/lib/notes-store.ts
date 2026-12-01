// ═══════════════════════════════════════════
// Notes Store — Upstash Redis
// ═══════════════════════════════════════════

import { redis } from "./redis";

export interface StoredNote {
  id: string;
  lectureId: string;
  heading: string;
  contentHtml: string;
  translationHtml: string | null;
  authorName: string;
  authorEmail: string | null;
  authorLinkedin: string | null;
  defaultAvatarIndex: number;
  contentLanguage: string;
  translationNote: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  imageUrls: string[];
}

const KEY = (id: string) => `note:${id}`;
const LECTURE_SET = (lid: string) => `notes:lecture:${lid}`;
const ALL_SET = "notes:all";

export async function saveNote(note: StoredNote): Promise<void> {
  const pipeline = redis.pipeline();
  pipeline.set(KEY(note.id), JSON.stringify(note));
  pipeline.sadd(LECTURE_SET(note.lectureId), note.id);
  pipeline.sadd(ALL_SET, note.id);
  await pipeline.exec();
}

export async function getNote(id: string): Promise<StoredNote | null> {
  const raw = await redis.get<string>(KEY(id));
  if (!raw) return null;
  return typeof raw === "string" ? JSON.parse(raw) : (raw as unknown as StoredNote);
}

export async function updateNoteStatus(
  id: string,
  status: "approved" | "rejected"
): Promise<void> {
  const note = await getNote(id);
  if (!note) return;
  note.status = status;
  await redis.set(KEY(id), JSON.stringify(note));
}

export async function deleteNote(id: string): Promise<StoredNote | null> {
  const note = await getNote(id);
  if (!note) return null;
  const pipeline = redis.pipeline();
  pipeline.del(KEY(id));
  pipeline.srem(LECTURE_SET(note.lectureId), id);
  pipeline.srem(ALL_SET, id);
  await pipeline.exec();
  return note;
}

export async function getApprovedNotesForLecture(
  lectureId: string
): Promise<StoredNote[]> {
  const ids = await redis.smembers(LECTURE_SET(lectureId));
  if (!ids || ids.length === 0) return [];

  const notes: StoredNote[] = [];
  // Fetch in batches via pipeline
  const pipeline = redis.pipeline();
  for (const id of ids) pipeline.get(KEY(id as string));
  const results = await pipeline.exec();

  for (const raw of results) {
    if (!raw) continue;
    const note: StoredNote =
      typeof raw === "string" ? JSON.parse(raw) : (raw as unknown as StoredNote);
    if (note.status === "approved") notes.push(note);
  }

  return notes.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getAllNotes(): Promise<StoredNote[]> {
  const ids = await redis.smembers(ALL_SET);
  if (!ids || ids.length === 0) return [];

  const pipeline = redis.pipeline();
  for (const id of ids) pipeline.get(KEY(id as string));
  const results = await pipeline.exec();

  const notes: StoredNote[] = [];
  for (const raw of results) {
    if (!raw) continue;
    const note: StoredNote =
      typeof raw === "string" ? JSON.parse(raw) : (raw as unknown as StoredNote);
    notes.push(note);
  }

  return notes.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

