// ═══════════════════════════════════════════
// Notes Store — Upstash Redis
// ═══════════════════════════════════════════

import { redis } from "./redis";

export interface StoredNote {
  id: string;
  lectureId: string;
  heading: string;
  translationHeading?: string | null;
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
const APPROVED_COUNTS_HASH = "notes:approved:counts";

/** Parse and normalize a StoredNote returned from Redis. */
function parseNote(raw: unknown): StoredNote {
  const note: StoredNote =
    typeof raw === "string" ? JSON.parse(raw) : (raw as StoredNote);
  return {
    ...note,
    imageUrls: Array.isArray(note.imageUrls) ? note.imageUrls : [],
  };
}

// Atomic status update + approved-count adjustment
const UPDATE_STATUS_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return nil end
local note = cjson.decode(raw)
local prev = note['status']
local nextStatus = ARGV[1]
local lid = note['lectureId']
if prev ~= nextStatus then
  note['status'] = nextStatus
  redis.call('SET', KEYS[1], cjson.encode(note))
  if prev ~= 'approved' and nextStatus == 'approved' then
    redis.call('HINCRBY', KEYS[2], lid, 1)
  elseif prev == 'approved' and nextStatus ~= 'approved' then
    local newVal = redis.call('HINCRBY', KEYS[2], lid, -1)
    if newVal <= 0 then
      redis.call('HDEL', KEYS[2], lid)
    end
  end
end
return prev
`;

// Atomic delete + approved-count decrement if note was approved
const DELETE_NOTE_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return nil end
local note = cjson.decode(raw)
local lid = note['lectureId']
redis.call('DEL', KEYS[1])
redis.call('SREM', 'notes:lecture:' .. lid, ARGV[1])
redis.call('SREM', KEYS[2], ARGV[1])
if note['status'] == 'approved' then
  local newVal = redis.call('HINCRBY', KEYS[3], lid, -1)
  if newVal <= 0 then
    redis.call('HDEL', KEYS[3], lid)
  end
end
return raw
`;

export async function saveNote(note: StoredNote): Promise<void> {
  const pipeline = redis.pipeline();
  pipeline.set(KEY(note.id), JSON.stringify(note));
  pipeline.sadd(LECTURE_SET(note.lectureId), note.id);
  pipeline.sadd(ALL_SET, note.id);
  if (note.status === "approved") {
    pipeline.hincrby(APPROVED_COUNTS_HASH, note.lectureId, 1);
  }
  await pipeline.exec();
}

export async function getNote(id: string): Promise<StoredNote | null> {
  const raw = await redis.get<string>(KEY(id));
  if (!raw) return null;
  return parseNote(raw);
}

/**
 * Update editable fields of a note (heading, translationHeading, translationHtml, imageUrls).
 * Preserves status, metadata, and counters.
 */
export async function updateNoteContent(
  id: string,
  updates: {
    heading?: string;
    translationHeading?: string | null;
    translationHtml?: string | null;
    imageUrls?: string[];
  }
): Promise<StoredNote | null> {
  const existing = await getNote(id);
  if (!existing) return null;

  const updated: StoredNote = {
    ...existing,
    ...(updates.heading !== undefined ? { heading: updates.heading } : {}),
    ...(updates.translationHeading !== undefined
      ? { translationHeading: updates.translationHeading }
      : {}),
    ...(updates.translationHtml !== undefined
      ? { translationHtml: updates.translationHtml }
      : {}),
    ...(updates.imageUrls !== undefined ? { imageUrls: updates.imageUrls } : {}),
  };

  await redis.set(KEY(id), JSON.stringify(updated));
  return updated;
}

/**
 * Atomically update a note's status and adjust the per-lecture approved count.
 * Returns the previous status, or null if the note does not exist.
 */
export async function updateNoteStatus(
  id: string,
  status: "approved" | "rejected"
): Promise<StoredNote["status"] | null> {
  const prev = await redis.eval<[string], StoredNote["status"] | null>(
    UPDATE_STATUS_LUA,
    [KEY(id), APPROVED_COUNTS_HASH],
    [status]
  );
  return prev ?? null;
}

/**
 * Atomically delete a note and decrement the per-lecture approved count
 * if the deleted note was approved.
 */
export async function deleteNote(id: string): Promise<StoredNote | null> {
  const raw = await redis.eval<[string], unknown>(
    DELETE_NOTE_LUA,
    [KEY(id), ALL_SET, APPROVED_COUNTS_HASH],
    [id]
  );
  if (!raw) return null;
  return parseNote(raw);
}

/**
 * Read approved Redis note counts for all lectures in a single Redis request.
 */
export async function getApprovedNoteCounts(): Promise<Record<string, number>> {
  const raw =
    await redis.hgetall<Record<string, number | string>>(APPROVED_COUNTS_HASH);
  if (!raw) return {};
  const counts: Record<string, number> = {};
  for (const [lectureId, val] of Object.entries(raw)) {
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) {
      counts[lectureId] = Math.floor(n);
    }
  }
  return counts;
}

/**
 * Rebuild the approved-notes counter hash from all stored notes.
 * Useful as an admin maintenance action if counters ever drift.
 */
export async function rebuildApprovedNoteCounts(): Promise<
  Record<string, number>
> {
  const all = await getAllNotes();
  const counts: Record<string, number> = {};
  for (const note of all) {
    if (note.status === "approved") {
      counts[note.lectureId] = (counts[note.lectureId] || 0) + 1;
    }
  }

  const pipeline = redis.pipeline();
  pipeline.del(APPROVED_COUNTS_HASH);
  if (Object.keys(counts).length > 0) {
    pipeline.hset(APPROVED_COUNTS_HASH, counts);
  }
  await pipeline.exec();

  return counts;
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
    const note = parseNote(raw);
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
    notes.push(parseNote(raw));
  }

  return notes.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}
