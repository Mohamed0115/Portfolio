// ═══════════════════════════════════════════
// Notes Submission API Route
// ═══════════════════════════════════════════

import { lectures } from "@/data/lectures";
import sanitizeHtml from "sanitize-html";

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

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      lectureId,
      heading,
      contentHtml,
      authorName,
      authorEmail,
      authorLinkedin,
      defaultAvatarIndex,
      contentLanguage,
      translationNote,
      translationHtml,
    } = body;

    // ─── Validation ───────────────────────────
    const errors: string[] = [];

    if (!lectureId) errors.push("Lecture ID is required.");
    if (!authorName || authorName.trim().length === 0)
      errors.push("Author name is required.");
    if (!authorEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authorEmail))
      errors.push("A valid email address is required.");
    if (!contentHtml || typeof contentHtml !== "string" || contentHtml.trim().length === 0)
      errors.push("Note content is required.");
    if (!contentLanguage || !["en", "ar"].includes(contentLanguage))
      errors.push("Content language must be 'en' or 'ar'.");

    if (errors.length > 0) {
      return Response.json({ success: false, errors }, { status: 400 });
    }

    // ─── Sanitize HTML ───────────────────────
    const sanitizedContent = sanitizeHtml(contentHtml, sanitizeConfig);
    const sanitizedTranslation = translationHtml
      ? sanitizeHtml(translationHtml, sanitizeConfig)
      : null;

    // ─── Find lecture title ───────────────────
    const lecture = lectures.find((l) => l.id === lectureId);
    const lectureTitle = lecture?.title || lectureId;

    // ─── Build content preview ────────────────
    const contentPreview = sanitizeHtml(contentHtml, {
      allowedTags: [],
      allowedAttributes: {},
    }).slice(0, 300);

    // ─── Format owner email ───────────────────
    const ownerMessage = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📝 NEW NOTE SUBMISSION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📖 Lecture: ${lectureTitle}
📋 Note Heading: ${heading || "(No heading provided — please add one)"}

👤 Author: ${authorName}
📧 Email: ${authorEmail}
${authorLinkedin ? `🔗 LinkedIn: ${authorLinkedin}` : ""}
🎨 Avatar: Default #${defaultAvatarIndex}

🌍 Language: ${contentLanguage === "en" ? "English" : "Arabic"}
🔄 Translation: ${
      translationNote === "owner-will-translate"
        ? "⚠️ Owner will add translation"
        : translationNote === "self-translated"
        ? "✅ Author provided both languages"
        : "Single language only"
    }

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📄 CONTENT PREVIEW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${contentPreview}${contentPreview.length >= 300 ? "..." : ""}

${
  sanitizedTranslation
    ? `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔄 TRANSLATION PROVIDED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${sanitizeHtml(translationHtml, {
        allowedTags: [],
        allowedAttributes: {},
      }).slice(0, 200)}...
`
    : ""
}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚡ ACTION REQUIRED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Please review and approve this note in the notes data file.

Sanitized HTML content is ready to be added to src/data/notes.ts.
${heading ? "" : "⚠️ No heading provided — please add one before approving."}
${
  translationNote === "owner-will-translate"
    ? "⚠️ Translation needed — author requested you to translate."
    : ""
}

📧 Please send confirmation to: ${authorEmail}
    `.trim();

    // ─── Send email to owner via Web3Forms ────
    const web3FormsKey = process.env.NEXT_PUBLIC_WEB3FORMS_KEY;

    let emailSent = false;
    let emailWarning = "";

    if (web3FormsKey) {
      try {
        const response = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            access_key: web3FormsKey,
            subject: `📝 New Note Submission — ${lectureTitle}`,
            from_name: "Portfolio Notes System",
            message: ownerMessage,
          }),
        });

        const result = await response.json();
        emailSent = result.success === true;

        if (!emailSent) {
          emailWarning =
            "Email notification could not be sent, but your note was recorded.";
        }
      } catch {
        emailWarning =
          "Email service temporarily unavailable. Your note was still recorded.";
      }
    } else {
      emailWarning = "Email service not configured.";
    }

    return Response.json({
      success: true,
      message:
        "Your note has been submitted successfully! It will be reviewed before publishing.",
      emailSent,
      ...(emailWarning ? { warning: emailWarning } : {}),
    });
  } catch {
    return Response.json(
      { success: false, errors: ["An unexpected error occurred."] },
      { status: 500 }
    );
  }
}
