// ═══════════════════════════════════════════
// Notes Submission API Route  (Phase 2)
// ═══════════════════════════════════════════
//
// - Stores note in Upstash Redis (status: pending)
// - Images are Blob URLs (no base64)
// - Owner email with approve/reject links
// - Submitter gets short fixed confirmation
// - Honeypot, Redis rate limiting, strict validation

import { lectures } from "@/data/lectures";
import sanitizeHtml from "sanitize-html";
import { sendOwnerNotification, sendSubmitterConfirmation } from "@/lib/email";
import { checkRateLimit, checkEmailRateLimit } from "@/lib/rate-limit";
import {
  processContentForOwner,
  buildOwnerHtml,
  htmlToPlainText,
} from "@/lib/email-content";
import { saveNote } from "@/lib/notes-store";
import {
  isOwnBlobUrl,
  extractImageUrls,
  validateImageMagicBytes,
  deleteBlobUrls,
  markBlobAttached,
} from "@/lib/blob-helpers";
import { generateApprovalToken } from "@/lib/approval";

// ─── Sanitization Config ─────────────────

const sanitizeConfig: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "h2", "h3", "strong", "em", "a", "ul", "ol", "li",
    "blockquote", "code", "pre", "img", "iframe", "br", "div",
  ],
  allowedAttributes: {
    img: ["src", "alt", "class"],
    iframe: [
      "src", "frameborder", "allowfullscreen", "allow", "width", "height",
    ],
    div: ["data-video-embed", "class"],
    a: ["href", "target", "rel", "class"],
    "*": ["dir"],
  },
  allowedIframeHostnames: [
    "www.youtube.com",
    "youtube.com",
    "player.vimeo.com",
  ],
  allowedSchemesByTag: {
    img: ["https"],
  },
};

// ─── Strict Email Validation ─────────────

function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  const re =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!re.test(email)) return false;
  const domain = email.split("@")[1];
  if (!domain) return false;
  const tld = domain.split(".").pop();
  if (!tld || tld.length < 2 || tld.length > 63) return false;
  const local = email.split("@")[0];
  if (local.length < 1 || local.length > 64) return false;
  return true;
}

// ─── Submission ID generator ─────────────

function generateSubmissionId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `NOTE-${ts}-${rand}`;
}

// ─── Route Handler ───────────────────────

export async function POST(request: Request) {
  const startTime = Date.now();

  try {
    // ─── 1. Rate limit (per-IP) ─────────────
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const maskedIp = ip.slice(0, 3) + "***";

    console.log(`[notes/submit] ── New submission from IP: ${maskedIp}`);

    const rateCheck = await checkRateLimit(ip);
    if (!rateCheck.allowed) {
      const retryMin = Math.ceil((rateCheck.retryAfterSeconds || 900) / 60);
      console.warn(
        `[notes/submit] ✗ Rate limit exceeded for ${maskedIp} — retry in ${retryMin}m`
      );
      return Response.json(
        {
          success: false,
          errors: [
            `Too many submissions. Please try again in ${retryMin} minutes.`,
          ],
        },
        { status: 429 }
      );
    }
    console.log(
      `[notes/submit] Rate OK — ${rateCheck.remaining} remaining for ${maskedIp}`
    );

    // ─── 2. Parse body ──────────────────────
    const body = await request.json();

    // ─── 3. Honeypot check ──────────────────
    if (body._honeypot) {
      console.warn(`[notes/submit] ✗ Honeypot triggered from ${maskedIp}`);
      return Response.json({
        success: true,
        submissionId: "NOTE-fake-0000",
        timestamp: new Date().toISOString(),
        message: "Your note has been submitted successfully!",
      });
    }

    const {
      lectureId,
      heading,
      contentHtml,
      authorName: rawAuthorName,
      authorEmail: rawAuthorEmail,
      authorLinkedin,
      defaultAvatarIndex,
      contentLanguage,
      translationNote,
      translationHtml,
    } = body;

    // ─── 4. Validation ──────────────────────
    console.log(`[notes/submit] Validating — lecture: ${lectureId}`);
    const errors: string[] = [];

    if (!lectureId) errors.push("Lecture ID is required.");

    const authorName =
      typeof rawAuthorName === "string" && rawAuthorName.trim().length > 0
        ? rawAuthorName.trim()
        : "Anonymous";
    if (typeof rawAuthorName === "string" && rawAuthorName.length > 100)
      errors.push("Author name is too long.");

    const authorEmail =
      typeof rawAuthorEmail === "string" && rawAuthorEmail.trim().length > 0
        ? rawAuthorEmail.trim()
        : null;
    if (authorEmail && !isValidEmail(authorEmail))
      errors.push("The email address provided is not valid.");

    if (
      !contentHtml ||
      typeof contentHtml !== "string" ||
      contentHtml.trim().length === 0
    )
      errors.push("Note content is required.");
    if (typeof contentHtml === "string" && contentHtml.length > 500_000)
      errors.push("Note content is too large.");
    if (!contentLanguage || !["en", "ar"].includes(contentLanguage))
      errors.push("Content language must be 'en' or 'ar'.");

    if (errors.length > 0) {
      console.warn(`[notes/submit] ✗ Validation failed: ${errors.join("; ")}`);
      return Response.json({ success: false, errors }, { status: 400 });
    }
    console.log(`[notes/submit] ✓ Validation passed`);

    // ─── 5. Sanitize HTML ───────────────────
    const sanitizedContent = sanitizeHtml(contentHtml, sanitizeConfig);
    const sanitizedTranslation = translationHtml
      ? sanitizeHtml(translationHtml, sanitizeConfig)
      : null;
    console.log(
      `[notes/submit] ✓ Sanitized — content: ${sanitizedContent.length} chars`
    );

    // ─── 6. Validate image URLs ─────────────
    const contentImages = extractImageUrls(sanitizedContent);
    const translationImages = sanitizedTranslation
      ? extractImageUrls(sanitizedTranslation)
      : [];
    const allImageUrls = [...new Set([...contentImages, ...translationImages])];

    // All images must be from our Blob store
    for (const imgUrl of allImageUrls) {
      if (!isOwnBlobUrl(imgUrl)) {
        console.warn(`[notes/submit] ✗ Non-blob image rejected: ${imgUrl.slice(0, 60)}`);
        return Response.json(
          { success: false, errors: ["Images must be uploaded through the editor. External image URLs are not allowed."] },
          { status: 400 }
        );
      }
    }

    // Validate magic bytes
    for (const imgUrl of allImageUrls) {
      const mime = await validateImageMagicBytes(imgUrl);
      if (!mime) {
        console.warn(`[notes/submit] ✗ Invalid magic bytes for: ${imgUrl.slice(0, 60)}`);
        await deleteBlobUrls([imgUrl]);
        return Response.json(
          { success: false, errors: ["One or more images failed validation. Please re-upload."] },
          { status: 400 }
        );
      }
    }
    console.log(`[notes/submit] ✓ ${allImageUrls.length} image(s) validated`);

    // ─── 7. Generate IDs ────────────────────
    const submissionId = generateSubmissionId();
    const timestamp = new Date().toISOString();
    console.log(`[notes/submit] ✓ Generated ID: ${submissionId}`);

    // ─── 8. Store in Redis ──────────────────
    await saveNote({
      id: submissionId,
      lectureId,
      heading: heading || "",
      contentHtml: sanitizedContent,
      translationHtml: sanitizedTranslation,
      authorName,
      authorEmail,
      authorLinkedin: authorLinkedin || null,
      defaultAvatarIndex: defaultAvatarIndex ?? 0,
      contentLanguage,
      translationNote: translationNote || "none",
      status: "pending",
      createdAt: timestamp,
      imageUrls: allImageUrls,
    });

    // Mark blobs as attached
    for (const url of allImageUrls) {
      await markBlobAttached(url);
    }
    console.log(`[notes/submit] ✓ Stored in Redis`);

    // ─── 9. Find lecture title ──────────────
    const lecture = lectures.find((l) => l.id === lectureId);
    const lectureTitle = lecture?.title || lectureId;

    // ─── 10. Build owner email with approve/reject links ─
    const siteUrl = process.env.SITE_URL || "https://engmohamedali.vercel.app";
    const approveToken = generateApprovalToken(submissionId, "approve");
    const rejectToken = generateApprovalToken(submissionId, "reject");
    const approveUrl = `${siteUrl}/api/notes/approve?token=${encodeURIComponent(approveToken)}`;
    const rejectUrl = `${siteUrl}/api/notes/approve?token=${encodeURIComponent(rejectToken)}`;

    const ownerContent = processContentForOwner(sanitizedContent);
    const ownerTranslation = sanitizedTranslation
      ? processContentForOwner(sanitizedTranslation)
      : null;

    const allAttachments = [
      ...ownerContent.attachments,
      ...(ownerTranslation?.attachments || []),
    ];

    const ownerHtml = buildOwnerHtml({
      lectureTitle,
      submissionId,
      timestamp,
      heading: heading || null,
      authorName,
      authorEmail,
      authorLinkedin: authorLinkedin || null,
      defaultAvatarIndex: defaultAvatarIndex ?? 0,
      contentLanguage,
      translationNote: translationNote || "none",
      contentHtml: ownerContent.processedHtml,
      translationHtml: ownerTranslation?.processedHtml || null,
      approveUrl,
      rejectUrl,
    });
    const ownerPlainText = htmlToPlainText(ownerHtml);

    // ─── 11. Send owner email (MUST succeed) ─
    console.log(`[notes/submit] Sending owner notification...`);
    try {
      const ownerMsgId = await sendOwnerNotification({
        subject: `📝 New Note Submission — ${lectureTitle}`,
        text: ownerPlainText,
        html: ownerHtml,
        attachments: allAttachments,
      });
      console.log(`[notes/submit] ✓ Owner email sent — messageId: ${ownerMsgId}`);
    } catch (err) {
      console.error(`[notes/submit] ✗ Owner email FAILED:`, err);
      // Note is still saved in Redis; don't delete it
      return Response.json(
        {
          success: false,
          errors: [
            "Could not send the notification email. Your note was saved but the owner was not notified. Please try again later.",
          ],
        },
        { status: 502 }
      );
    }

    // ─── 12. Send confirmation (only if email provided) ─
    let confirmationSent = false;
    if (authorEmail) {
      const ownerEmail = process.env.OWNER_EMAIL || "the site owner";
      const emailRateCheck = await checkEmailRateLimit(authorEmail);
      if (!emailRateCheck.allowed) {
        console.warn(`[notes/submit] ⚠ Email rate limit reached — skipping confirmation`);
      } else {
        console.log(`[notes/submit] Sending short confirmation...`);
        try {
          const confirmMsgId = await sendSubmitterConfirmation({
            to: authorEmail,
            lectureTitle,
            submissionId,
            timestamp,
            ownerEmail,
          });
          confirmationSent = true;
          console.log(`[notes/submit] ✓ Confirmation sent — messageId: ${confirmMsgId}`);
        } catch (err) {
          console.error(`[notes/submit] ⚠ Confirmation FAILED (non-blocking):`, err);
        }
      }
    } else {
      console.log(`[notes/submit] ℹ No email — skipping confirmation`);
    }

    // ─── 13. Done ───────────────────────────
    const elapsed = Date.now() - startTime;
    console.log(`[notes/submit] ✓ Complete in ${elapsed}ms`);

    return Response.json({
      success: true,
      submissionId,
      timestamp,
      confirmationSent,
      message: "Your note has been submitted successfully! It will be reviewed before publishing.",
    });
  } catch (err) {
    console.error(`[notes/submit] ✗ Unexpected error:`, err);
    return Response.json(
      { success: false, errors: ["An unexpected error occurred."] },
      { status: 500 }
    );
  }
}
