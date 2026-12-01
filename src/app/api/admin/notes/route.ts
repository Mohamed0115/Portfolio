// ═══════════════════════════════════════════
// Admin Notes Route  (protected by ADMIN_SECRET)
// ═══════════════════════════════════════════

import {
  getAllNotes,
  deleteNote,
  rebuildApprovedNoteCounts,
} from "@/lib/notes-store";
import { deleteBlobUrls } from "@/lib/blob-helpers";
import { isAdminRequest } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";

// GET — list all notes
export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const notes = await getAllNotes();
  return Response.json({
    count: notes.length,
    notes: notes.map((n) => ({
      id: n.id,
      lectureId: n.lectureId,
      heading: n.heading,
      translationHeading: n.translationHeading ?? null,
      authorName: n.authorName,
      authorEmail: n.authorEmail,
      contentLanguage: n.contentLanguage,
      translationNote: n.translationNote,
      hasTranslation: Boolean(n.translationHtml && n.translationHtml.trim().length > 0),
      status: n.status,
      createdAt: n.createdAt,
      imageCount: n.imageUrls.length,
    })),
  });
}

// DELETE — delete a note by id
export async function DELETE(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { noteId } = body;

  if (!noteId || typeof noteId !== "string") {
    return Response.json({ error: "noteId is required" }, { status: 400 });
  }

  const deleted = await deleteNote(noteId);
  if (!deleted) {
    return Response.json({ error: "Note not found" }, { status: 404 });
  }

  // Delete associated blobs
  if (deleted.imageUrls.length > 0) {
    await deleteBlobUrls(deleted.imageUrls);
  }

  // Revalidate lecture pages if the deleted note was publicly visible
  if (deleted.status === "approved") {
    revalidatePath(`/lectures/${deleted.lectureId}/notes`);
    revalidatePath("/lectures");
  }

  console.log(`[admin] Deleted note ${noteId} (${deleted.imageUrls.length} blobs)`);

  return Response.json({
    success: true,
    deleted: {
      id: deleted.id,
      lectureId: deleted.lectureId,
      heading: deleted.heading,
      blobsDeleted: deleted.imageUrls.length,
    },
  });
}

// POST — maintenance actions (e.g. rebuild approved-note counters from stored notes)
export async function POST(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let action = "rebuild-counts";
  try {
    const body = await request.json();
    if (body?.action && typeof body.action === "string") {
      action = body.action;
    }
  } catch {
    // Allow empty body to default to rebuild-counts
  }

  if (action !== "rebuild-counts") {
    return Response.json({ error: `Unknown action: ${action}` }, { status: 400 });
  }

  const counts = await rebuildApprovedNoteCounts();
  revalidatePath("/lectures");
  console.log(`[admin] Rebuilt approved note counts:`, counts);

  return Response.json({
    success: true,
    action: "rebuild-counts",
    counts,
  });
}

