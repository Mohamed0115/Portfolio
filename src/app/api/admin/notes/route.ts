// ═══════════════════════════════════════════
// Admin Notes Route  (protected by ADMIN_SECRET)
// ═══════════════════════════════════════════

import { getAllNotes, deleteNote } from "@/lib/notes-store";
import { deleteBlobUrls } from "@/lib/blob-helpers";

function isAuthed(request: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;
  return request.headers.get("x-admin-secret") === secret;
}

// GET — list all notes
export async function GET(request: Request) {
  if (!isAuthed(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const notes = await getAllNotes();
  return Response.json({
    count: notes.length,
    notes: notes.map((n) => ({
      id: n.id,
      lectureId: n.lectureId,
      heading: n.heading,
      authorName: n.authorName,
      status: n.status,
      createdAt: n.createdAt,
      imageCount: n.imageUrls.length,
    })),
  });
}

// DELETE — delete a note by id
export async function DELETE(request: Request) {
  if (!isAuthed(request)) {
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

