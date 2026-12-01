// ═══════════════════════════════════════════
// Admin Single Note Route — GET / PATCH
// ═══════════════════════════════════════════

import { revalidatePath } from "next/cache";
import { isAdminRequest } from "@/lib/admin-auth";
import {
  getNote,
  updateNoteContent,
  updateNoteStatus,
} from "@/lib/notes-store";
import { sanitizeNoteHtml, hasMeaningfulHtml } from "@/lib/note-sanitize";
import {
  isOwnBlobUrl,
  extractImageUrls,
  validateImageMagicBytes,
  deleteBlobUrls,
  markBlobAttached,
} from "@/lib/blob-helpers";
import { sendApprovalNotification } from "@/lib/email";

// GET /api/admin/notes/[id] — fetch full note for editing
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const note = await getNote(id);
  if (!note) {
    return Response.json({ error: "Note not found" }, { status: 404 });
  }

  return Response.json({ note });
}

// PATCH /api/admin/notes/[id] — edit heading/translation and/or approve/reject
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getNote(id);
  if (!existing) {
    return Response.json({ error: "Note not found" }, { status: 404 });
  }

  let body: {
    heading?: string;
    translationHeading?: string | null;
    translationHtml?: string | null;
    action?: "approve" | "reject";
  };

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // 1. Validate & save content edits if provided
  const hasEdits =
    body.heading !== undefined ||
    body.translationHeading !== undefined ||
    body.translationHtml !== undefined;

  let current = existing;

  if (hasEdits) {
    const nextHeading =
      typeof body.heading === "string"
        ? body.heading.trim().slice(0, 200)
        : existing.heading;

    const nextTranslationHeading =
      body.translationHeading === undefined
        ? existing.translationHeading ?? null
        : typeof body.translationHeading === "string" &&
          body.translationHeading.trim().length > 0
        ? body.translationHeading.trim().slice(0, 200)
        : null;

    let nextTranslationHtml = existing.translationHtml;
    let nextImageUrls = existing.imageUrls;

    if (body.translationHtml !== undefined) {
      if (
        typeof body.translationHtml === "string" &&
        body.translationHtml.length > 500_000
      ) {
        return Response.json(
          { error: "Translation content is too large." },
          { status: 400 }
        );
      }

      const rawSanitized =
        typeof body.translationHtml === "string"
          ? sanitizeNoteHtml(body.translationHtml)
          : "";

      nextTranslationHtml = hasMeaningfulHtml(rawSanitized)
        ? rawSanitized
        : null;

      // Validate any images in the translation HTML
      const newTranslationImgs = nextTranslationHtml
        ? extractImageUrls(nextTranslationHtml)
        : [];
      const existingSet = new Set(existing.imageUrls);

      for (const imgUrl of newTranslationImgs) {
        if (!isOwnBlobUrl(imgUrl)) {
          return Response.json(
            {
              error:
                "Images must be uploaded through the editor. External image URLs are not allowed.",
            },
            { status: 400 }
          );
        }
        // Only fetch & validate magic bytes for newly added images
        if (!existingSet.has(imgUrl)) {
          const mime = await validateImageMagicBytes(imgUrl);
          if (!mime) {
            await deleteBlobUrls([imgUrl]);
            return Response.json(
              {
                error:
                  "One or more uploaded images failed validation. Please re-upload.",
              },
              { status: 400 }
            );
          }
          await markBlobAttached(imgUrl);
        }
      }

      const contentImgs = extractImageUrls(existing.contentHtml);
      nextImageUrls = [...new Set([...contentImgs, ...newTranslationImgs])];

      // Delete blobs that were removed from the translation
      const nextSet = new Set(nextImageUrls);
      const removedBlobs = existing.imageUrls.filter((u) => !nextSet.has(u));
      if (removedBlobs.length > 0) {
        await deleteBlobUrls(removedBlobs);
      }
    }

    const saved = await updateNoteContent(id, {
      heading: nextHeading,
      translationHeading: nextTranslationHeading,
      translationHtml: nextTranslationHtml,
      imageUrls: nextImageUrls,
    });
    if (saved) current = saved;

    revalidatePath(`/lectures/${current.lectureId}/notes`);
  }

  // 2. Execute approve / reject status transition if requested
  let emailSent = false;
  if (body.action === "approve" || body.action === "reject") {
    const newStatus = body.action === "approve" ? "approved" : "rejected";
    const previousStatus = await updateNoteStatus(id, newStatus);
    console.log(`[admin/notes] Note ${id}: ${previousStatus} → ${newStatus}`);

    if (newStatus === "rejected" && current.imageUrls.length > 0) {
      await deleteBlobUrls(current.imageUrls);
      await updateNoteContent(id, { imageUrls: [] });
    }

    if (newStatus === "approved" || previousStatus === "approved") {
      revalidatePath(`/lectures/${current.lectureId}/notes`);
      revalidatePath("/lectures");
    }

    if (current.authorEmail && previousStatus !== newStatus) {
      try {
        const siteUrl =
          process.env.SITE_URL || "https://engmohamedali.vercel.app";
        await sendApprovalNotification({
          to: current.authorEmail,
          noteId: current.id,
          lectureId: current.lectureId,
          action: newStatus,
          siteUrl,
        });
        emailSent = true;
      } catch (err) {
        console.error(`[admin/notes] Author notification failed:`, err);
      }
    }

    const refreshed = await getNote(id);
    if (refreshed) current = refreshed;
  }

  return Response.json({
    success: true,
    note: current,
    emailSent,
  });
}

