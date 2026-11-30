// ═══════════════════════════════════════════
// Notes Submission API Route
// ═══════════════════════════════════════════
//
// Phase 1: Nodemailer over Gmail SMTP
// - Email is OPTIONAL for the submitter
// - Owner: HTML email with full note, CID-attached images, video links
// - Submitter (if email given): short fixed confirmation (no user content)
// - Honeypot, per-IP + per-email rate limiting, strict validation
// - No silent failures

import { lectures } from "@/data/lectures";
import sanitizeHtml from "sanitize-html";
import { sendOwnerNotification, sendSubmitterConfirmation } from "@/lib/email";
import { checkRateLimit, checkEmailRateLimit } from "@/lib/rate-limit";
import {
  processContentForOwner,
  buildOwnerHtml,
  htmlToPlainText,
} from "@/lib/email-content";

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
    img: ["data", "http", "https"],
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

    const rateCheck = checkRateLimit(ip);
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
      // Return fake success so bots think it worked
      return Response.json({
        success: true,
        submissionId: "NOTE-fake-0000",
        timestamp: new Date().toISOString(),
        message:
          "Your note has been submitted successfully! It will be reviewed before publishing.",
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

    // Name: required, but fall back to "Anonymous" if truly empty
    const authorName =
      typeof rawAuthorName === "string" && rawAuthorName.trim().length > 0
        ? rawAuthorName.trim()
        : "Anonymous";
    if (typeof rawAuthorName === "string" && rawAuthorName.length > 100)
      errors.push("Author name is too long.");

    // Email: OPTIONAL — validate only if provided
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

    // ─── 6. Generate IDs ────────────────────
    const submissionId = generateSubmissionId();
    const timestamp = new Date().toISOString();
    console.log(`[notes/submit] ✓ Generated ID: ${submissionId}`);

    // ─── 7. Find lecture title ──────────────
    const lecture = lectures.find((l) => l.id === lectureId);
    const lectureTitle = lecture?.title || lectureId;

    // ─── 8. Process content for owner email ─
    const ownerContent = processContentForOwner(sanitizedContent);
    const ownerTranslation = sanitizedTranslation
      ? processContentForOwner(sanitizedTranslation)
      : null;

    const allAttachments = [
      ...ownerContent.attachments,
      ...(ownerTranslation?.attachments || []),
    ];
    console.log(
      `[notes/submit] ✓ Processed for owner — ${allAttachments.length} image attachment(s)`
    );

    // Build owner HTML email
    const ownerHtml = buildOwnerHtml({
      lectureTitle,
      submissionId,
      timestamp,
      heading: heading || null,
      authorName,
      authorEmail,
      authorLinkedin: authorLinkedin || null,
      defaultAvatarIndex,
      contentLanguage,
      translationNote,
      contentHtml: ownerContent.processedHtml,
      translationHtml: ownerTranslation?.processedHtml || null,
    });
    const ownerPlainText = htmlToPlainText(ownerHtml);

    // ─── 9. Send owner email (MUST succeed) ─
    console.log(`[notes/submit] Sending owner notification...`);
    try {
      const ownerMsgId = await sendOwnerNotification({
        subject: `📝 New Note Submission — ${lectureTitle}`,
        text: ownerPlainText,
        html: ownerHtml,
        attachments: allAttachments,
      });
      console.log(
        `[notes/submit] ✓ Owner email sent — messageId: ${ownerMsgId}`
      );
    } catch (err) {
      console.error(`[notes/submit] ✗ Owner email FAILED:`, err);
      return Response.json(
        {
          success: false,
          errors: [
            "Could not send the notification email. Your note was NOT recorded. Please try again later.",
          ],
        },
        { status: 502 }
      );
    }

    // ─── 10. Send confirmation (only if email provided) ─
    let confirmationSent = false;
    if (authorEmail) {
      const ownerEmail = process.env.OWNER_EMAIL || "the site owner";

      // Per-email rate limit (max 2 per address per hour)
      const emailRateCheck = checkEmailRateLimit(authorEmail);
      if (!emailRateCheck.allowed) {
        console.warn(
          `[notes/submit] ⚠ Email rate limit reached for submitter — skipping confirmation`
        );
      } else {
        console.log(
          `[notes/submit] Sending short confirmation to submitter...`
        );
        try {
          const confirmMsgId = await sendSubmitterConfirmation({
            to: authorEmail,
            lectureTitle,
            submissionId,
            timestamp,
            ownerEmail,
          });
          confirmationSent = true;
          console.log(
            `[notes/submit] ✓ Confirmation sent — messageId: ${confirmMsgId}`
          );
        } catch (err) {
          console.error(
            `[notes/submit] ⚠ Confirmation to submitter FAILED (non-blocking):`,
            err
          );
        }
      }
    } else {
      console.log(
        `[notes/submit] ℹ No email provided — skipping confirmation`
      );
    }

    // ─── 11. Done ───────────────────────────
    const elapsed = Date.now() - startTime;
    console.log(`[notes/submit] ✓ Complete in ${elapsed}ms`);

    return Response.json({
      success: true,
      submissionId,
      timestamp,
      confirmationSent,
      message:
        "Your note has been submitted successfully! It will be reviewed before publishing.",
    });
  } catch (err) {
    console.error(`[notes/submit] ✗ Unexpected error:`, err);
    return Response.json(
      { success: false, errors: ["An unexpected error occurred."] },
      { status: 500 }
    );
  }
}
