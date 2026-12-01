// ═══════════════════════════════════════════
// Note Approval Route (GET = page, POST = action)
// ═══════════════════════════════════════════

import { verifyApprovalToken } from "@/lib/approval";
import { getNote, updateNoteStatus, updateNoteContent } from "@/lib/notes-store";
import { deleteBlobUrls } from "@/lib/blob-helpers";
import { revalidatePath } from "next/cache";
import { sendApprovalNotification } from "@/lib/email";

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ─── HTML page renderer ─────────────────

function renderPage(title: string, message: string, extra: string | null): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:40px 20px;background:#f4f5f7;font-family:Arial,sans-serif;display:flex;justify-content:center;">
<div style="max-width:500px;width:100%;background:white;border-radius:12px;padding:32px;border:1px solid #e2e5e9;text-align:center;">
  <h1 style="margin:0 0 16px;font-size:24px;color:#1e293b;">${title}</h1>
  <p style="color:#555;font-size:14px;line-height:1.6;">${message}</p>
  ${extra || ""}
</div>
</body></html>`;
}

// ─── GET: Show confirmation page with POST button ───

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return new Response(renderPage("Error", "Missing token.", null), {
      status: 400,
      headers: { "Content-Type": "text/html" },
    });
  }

  const result = verifyApprovalToken(token);
  if (!result.valid) {
    return new Response(
      renderPage("Error", result.error || "Invalid token.", null),
      { status: 400, headers: { "Content-Type": "text/html" } }
    );
  }

  const note = await getNote(result.noteId!);
  if (!note) {
    return new Response(renderPage("Error", "Note not found.", null), {
      status: 404,
      headers: { "Content-Type": "text/html" },
    });
  }

  const actionLabel = result.action === "approve" ? "Approve" : "Reject";
  const color = result.action === "approve" ? "#22c55e" : "#ef4444";
  const statusMsg =
    note.status !== "pending"
      ? `<p style="color:#e67e22;font-size:13px;margin-top:8px;">Note is already <strong>${note.status}</strong>. Submitting will update it.</p>`
      : "";

  const headingInput =
    result.action === "approve"
      ? `<div style="text-align:left;margin:16px 0 4px;">
           <label for="heading" style="display:block;font-size:12px;color:#555;margin-bottom:6px;font-weight:600;">
             Heading (optional)
           </label>
           <input
             id="heading"
             name="heading"
             type="text"
             dir="auto"
             maxlength="200"
             value="${escapeAttr(note.heading || "")}"
             placeholder="Add or edit note heading..."
             style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;color:#1e293b;"
           />
         </div>`
      : "";

  return new Response(
    renderPage(
      `${actionLabel} Note`,
      `Note <code>${note.id}</code> by "${escapeAttr(note.authorName)}" for lecture "${escapeAttr(note.lectureId)}".`,
      `<form method="POST" action="/api/notes/approve?token=${encodeURIComponent(token)}">
         ${headingInput}
         <button type="submit" style="background:${color};color:white;padding:14px 36px;border:none;border-radius:8px;font-size:16px;cursor:pointer;margin-top:16px;font-weight:600;">
           ${actionLabel} Note
         </button>
       </form>
       ${statusMsg}`
    ),
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}

// ─── POST: Execute the action ───────────

export async function POST(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return new Response(renderPage("Error", "Missing token.", null), {
      status: 400,
      headers: { "Content-Type": "text/html" },
    });
  }

  const result = verifyApprovalToken(token);
  if (!result.valid) {
    return new Response(
      renderPage("Error", result.error || "Invalid token.", null),
      { status: 400, headers: { "Content-Type": "text/html" } }
    );
  }

  const note = await getNote(result.noteId!);
  if (!note) {
    return new Response(renderPage("Error", "Note not found.", null), {
      status: 404,
      headers: { "Content-Type": "text/html" },
    });
  }

  const newStatus = result.action === "approve" ? "approved" : "rejected";

  // Optional heading supplied from the approve confirmation form
  if (newStatus === "approved") {
    try {
      const contentType = request.headers.get("content-type") || "";
      if (
        contentType.includes("application/x-www-form-urlencoded") ||
        contentType.includes("multipart/form-data")
      ) {
        const formData = await request.formData();
        const rawHeading = formData.get("heading");
        if (typeof rawHeading === "string") {
          const trimmedHeading = rawHeading.trim().slice(0, 200);
          if (trimmedHeading !== note.heading) {
            await updateNoteContent(note.id, { heading: trimmedHeading });
          }
        }
      }
    } catch {
      // Ignore missing/empty form body
    }
  }

  // Idempotent — atomic status + approved-count update
  const previousStatus = await updateNoteStatus(note.id, newStatus);
  console.log(`[approve] Note ${note.id}: ${previousStatus} → ${newStatus}`);

  if (newStatus === "rejected" && note.imageUrls.length > 0) {
    await deleteBlobUrls(note.imageUrls);
    console.log(`[approve] Deleted ${note.imageUrls.length} blob(s)`);
  }

  if (newStatus === "approved" || previousStatus === "approved") {
    revalidatePath(`/lectures/${note.lectureId}/notes`);
    revalidatePath("/lectures");
  }

  // Notify author
  if (note.authorEmail) {
    try {
      const siteUrl =
        process.env.SITE_URL || "https://engmohamedali.vercel.app";
      await sendApprovalNotification({
        to: note.authorEmail,
        noteId: note.id,
        lectureId: note.lectureId,
        action: newStatus,
        siteUrl,
      });
      console.log(`[approve] Author notified at ${note.authorEmail}`);
    } catch (err) {
      console.error(`[approve] Author notification failed:`, err);
    }
  }

  const icon = newStatus === "approved" ? "✅" : "❌";
  const msg =
    newStatus === "approved"
      ? "Note has been approved and is now published!"
      : "Note has been rejected.";

  return new Response(renderPage(`${icon} ${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}`, msg, null), {
    status: 200,
    headers: { "Content-Type": "text/html" },
  });
}

