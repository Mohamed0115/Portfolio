// ═══════════════════════════════════════════
// Email Content Processing
// ═══════════════════════════════════════════

// ─── Limits ──────────────────────────────

const MAX_IMAGE_DECODED_BYTES = 1_000_000; // 1 MB per image
const MAX_TOTAL_ATTACHMENT_BYTES = 8_000_000; // 8 MB total

// ─── Types ───────────────────────────────

export interface CidAttachment {
  filename: string;
  content: Buffer;
  cid: string;
  contentType: string;
}

// ─── Helpers ─────────────────────────────

function parseDataUri(
  dataUri: string
): { mime: string; base64: string } | null {
  const match = dataUri.match(/^data:(image\/[a-z+]+);base64,(.+)$/i);
  if (!match) return null;
  return { mime: match[1], base64: match[2] };
}

function mimeToExt(mime: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
  };
  return map[mime] || "bin";
}

function embedToWatchUrl(embedUrl: string): string {
  const ytMatch = embedUrl.match(/youtube\.com\/embed\/([^?&#]+)/);
  if (ytMatch) return `https://www.youtube.com/watch?v=${ytMatch[1]}`;

  const vimeoMatch = embedUrl.match(/player\.vimeo\.com\/video\/(\d+)/);
  if (vimeoMatch) return `https://vimeo.com/${vimeoMatch[1]}`;

  return embedUrl;
}

// ─── Owner: full content with CID images ─

export function processContentForOwner(html: string): {
  processedHtml: string;
  attachments: CidAttachment[];
} {
  const attachments: CidAttachment[] = [];
  let totalBytes = 0;
  let imgIdx = 0;

  let out = html.replace(
    /<img\s+[^>]*src="(data:[^"]+)"[^>]*\/?>/gi,
    (_match, dataUri: string) => {
      const parsed = parseDataUri(dataUri);
      if (!parsed)
        return '<p style="color:#999;">[Image: unrecognised format]</p>';

      const buf = Buffer.from(parsed.base64, "base64");

      if (buf.length > MAX_IMAGE_DECODED_BYTES) {
        const mb = (buf.length / 1_000_000).toFixed(1);
        return `<p style="color:#e67e22;font-style:italic;">[Image omitted: ${mb}\u00a0MB — too large for email]</p>`;
      }
      if (totalBytes + buf.length > MAX_TOTAL_ATTACHMENT_BYTES) {
        return '<p style="color:#e67e22;font-style:italic;">[Image omitted: total attachment limit reached]</p>';
      }

      imgIdx++;
      const cid = `noteimg${imgIdx}`;
      attachments.push({
        filename: `image${imgIdx}.${mimeToExt(parsed.mime)}`,
        content: buf,
        cid,
        contentType: parsed.mime,
      });
      totalBytes += buf.length;

      return `<img src="cid:${cid}" style="max-width:100%;height:auto;border-radius:8px;margin:8px 0;" />`;
    }
  );

  out = out.replace(
    /<img\s+[^>]*src="https?:\/\/[^"]*"[^>]*\/?>/gi,
    '<p style="color:#999;font-style:italic;">[Remote image not shown in email]</p>'
  );

  out = out.replace(
    /<div[^>]*data-video-embed[^>]*>[\s\S]*?<iframe[^>]*src="([^"]*)"[^>]*>[\s\S]*?<\/iframe>[\s\S]*?<\/div>/gi,
    (_m, embedUrl: string) => {
      const url = embedToWatchUrl(embedUrl);
      return `<p style="background:#f0f8ff;border-left:4px solid #3b82f6;padding:12px 16px;margin:12px 0;border-radius:4px;">
        <span style="font-size:16px;">▶</span>
        <strong style="margin:0 6px;">Video:</strong>
        <a href="${url}" style="color:#3b82f6;text-decoration:underline;">${url}</a>
      </p>`;
    }
  );

  return { processedHtml: out, attachments };
}

// ─── Plain-text fallback from HTML ───────

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ─── Email HTML wrappers ─────────────────

const WRAPPER_TOP = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e5e9;">`;

const WRAPPER_BOTTOM = `</table>
</td></tr></table></body></html>`;

function metaRow(label: string, value: string): string {
  return `<tr>
    <td style="padding:4px 16px 4px 0;color:#888;font-size:13px;white-space:nowrap;vertical-align:top;">${label}</td>
    <td style="padding:4px 0;font-size:13px;color:#333;">${value}</td>
  </tr>`;
}

// ─── Owner HTML email ────────────────────

export function buildOwnerHtml(opts: {
  lectureTitle: string;
  submissionId: string;
  timestamp: string;
  heading: string | null;
  authorName: string;
  authorEmail: string | null;
  authorLinkedin: string | null;
  defaultAvatarIndex: number;
  contentLanguage: string;
  translationNote: string;
  contentHtml: string;
  translationHtml: string | null;
}): string {
  const langLabel = opts.contentLanguage === "en" ? "English" : "Arabic";
  const translationLabel =
    opts.translationNote === "owner-will-translate"
      ? "⚠️ Owner will add translation"
      : opts.translationNote === "self-translated"
      ? "✅ Author provided both"
      : "Single language only";

  const emailDisplay = opts.authorEmail
    ? `&lt;${opts.authorEmail}&gt;`
    : '<span style="color:#999;">(no email provided)</span>';

  let body = `${WRAPPER_TOP}
    <tr><td style="background:#1e293b;padding:24px 32px;">
      <h1 style="margin:0;color:#ffffff;font-size:20px;">📝 New Note Submission</h1>
    </td></tr>
    <tr><td style="padding:24px 32px 16px;">
      <table cellpadding="0" cellspacing="0" style="width:100%;">
        ${metaRow("🆔 Submission ID", `<code style="background:#f0f0f0;padding:2px 6px;border-radius:4px;font-size:12px;">${opts.submissionId}</code>`)}
        ${metaRow("🕐 Timestamp", opts.timestamp)}
        ${metaRow("📖 Lecture", opts.lectureTitle)}
        ${metaRow(
          "📋 Heading",
          opts.heading ||
            '<span style="color:#e67e22;">No heading provided — please add one</span>'
        )}
        ${metaRow("👤 Author", `${opts.authorName} ${emailDisplay}`)}
        ${
          opts.authorLinkedin
            ? metaRow(
                "🔗 LinkedIn",
                `<a href="${opts.authorLinkedin}" style="color:#3b82f6;">${opts.authorLinkedin}</a>`
              )
            : ""
        }
        ${metaRow("🎨 Avatar", `Default #${opts.defaultAvatarIndex}`)}
        ${metaRow("🌍 Language", langLabel)}
        ${metaRow("🔄 Translation", translationLabel)}
      </table>
    </td></tr>
    <tr><td style="padding:0 32px;"><hr style="border:none;border-top:1px solid #e2e5e9;"></td></tr>
    <tr><td style="padding:16px 32px 8px;">
      <h2 style="margin:0 0 12px;font-size:16px;color:#1e293b;">Note Content</h2>
    </td></tr>
    <tr><td style="padding:0 32px 24px;">
      <div style="font-size:14px;line-height:1.7;color:#333;">${opts.contentHtml}</div>
    </td></tr>`;

  if (opts.translationHtml) {
    body += `
    <tr><td style="padding:0 32px;"><hr style="border:none;border-top:1px solid #e2e5e9;"></td></tr>
    <tr><td style="padding:16px 32px 8px;">
      <h2 style="margin:0 0 12px;font-size:16px;color:#1e293b;">Translation (${
        opts.contentLanguage === "en" ? "Arabic" : "English"
      })</h2>
    </td></tr>
    <tr><td style="padding:0 32px 24px;">
      <div style="font-size:14px;line-height:1.7;color:#333;" dir="${
        opts.contentLanguage === "en" ? "rtl" : "ltr"
      }">${opts.translationHtml}</div>
    </td></tr>`;
  }

  body += `
    <tr><td style="background:#f8f9fa;padding:16px 32px;border-top:1px solid #e2e5e9;">
      <p style="margin:0;font-size:12px;color:#888;">
        This email was sent by your Portfolio Notes System.
      </p>
    </td></tr>
  ${WRAPPER_BOTTOM}`;

  return body;
}
