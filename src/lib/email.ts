// ═══════════════════════════════════════════
// Email — Nodemailer over Gmail SMTP
// ═══════════════════════════════════════════

import nodemailer, { type Transporter } from "nodemailer";
import type { CidAttachment } from "./email-content";

function createTransporter(): Transporter {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error(
      "Missing email credentials: GMAIL_USER and GMAIL_APP_PASSWORD must be set"
    );
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

/**
 * Send the owner a notification about a new note submission.
 * Supports CID inline image attachments.
 * Throws on failure — caller must handle.
 */
export async function sendOwnerNotification(opts: {
  subject: string;
  text: string;
  html: string;
  attachments?: CidAttachment[];
}): Promise<string> {
  const ownerEmail = process.env.OWNER_EMAIL;
  if (!ownerEmail) {
    throw new Error("OWNER_EMAIL environment variable is not set");
  }

  const transporter = createTransporter();
  const info = await transporter.sendMail({
    from: `"Portfolio Notes" <${process.env.GMAIL_USER}>`,
    to: ownerEmail,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
    attachments: (opts.attachments || []).map((a) => ({
      filename: a.filename,
      content: a.content,
      cid: a.cid,
      contentType: a.contentType,
    })),
  });

  return info.messageId;
}

/**
 * Send the submitter a SHORT fixed confirmation (no user content).
 * Throws on failure — caller should log but not block.
 */
export async function sendSubmitterConfirmation(opts: {
  to: string;
  lectureTitle: string;
  submissionId: string;
  timestamp: string;
  ownerEmail: string;
}): Promise<string> {
  const transporter = createTransporter();

  const subject = `Note received — ${opts.lectureTitle}`;

  const textBody = [
    `Lecture: ${opts.lectureTitle}`,
    `Submission ID: ${opts.submissionId}`,
    `Submitted: ${opts.timestamp}`,
    ``,
    `Your note is under review.`,
    ``,
    `If you did not submit this, ignore this email or report abuse to ${opts.ownerEmail}.`,
  ].join("\n");

  const htmlBody = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e5e9;">
  <tr><td style="background:#1e293b;padding:24px 32px;">
    <h1 style="margin:0;color:#ffffff;font-size:20px;">Note Received</h1>
  </td></tr>
  <tr><td style="padding:24px 32px;">
    <table cellpadding="0" cellspacing="0" style="width:100%;">
      <tr><td style="padding:4px 0;color:#888;font-size:13px;">Lecture</td>
          <td style="padding:4px 0 4px 12px;font-size:13px;color:#333;">${opts.lectureTitle}</td></tr>
      <tr><td style="padding:4px 0;color:#888;font-size:13px;">Submission ID</td>
          <td style="padding:4px 0 4px 12px;font-size:13px;color:#333;"><code style="background:#f0f0f0;padding:2px 6px;border-radius:4px;font-size:12px;">${opts.submissionId}</code></td></tr>
      <tr><td style="padding:4px 0;color:#888;font-size:13px;">Submitted</td>
          <td style="padding:4px 0 4px 12px;font-size:13px;color:#333;">${opts.timestamp}</td></tr>
    </table>
    <p style="margin:20px 0 0;font-size:14px;color:#333;">Your note is under review.</p>
  </td></tr>
  <tr><td style="background:#f8f9fa;padding:16px 32px;border-top:1px solid #e2e5e9;">
    <p style="margin:0;font-size:12px;color:#888;">
      If you did not submit this, ignore this email or report abuse to ${opts.ownerEmail}.
    </p>
  </td></tr>
</table>
</td></tr></table></body></html>`;

  const info = await transporter.sendMail({
    from: `"Mohamed Ali Hamed" <${process.env.GMAIL_USER}>`,
    to: opts.to,
    subject,
    text: textBody,
    html: htmlBody,
  });

  return info.messageId;
}

/**
 * Send approval/rejection notification to the author.
 * Short fixed email — no user-written content.
 */
export async function sendApprovalNotification(opts: {
  to: string;
  noteId: string;
  lectureId: string;
  action: "approved" | "rejected";
  siteUrl: string;
}): Promise<string> {
  const transporter = createTransporter();

  const isApproved = opts.action === "approved";
  const subject = isApproved
    ? `Your note has been published!`
    : `Update on your note submission`;

  const noteUrl = `${opts.siteUrl}/lectures/${opts.lectureId}/notes`;

  const textBody = isApproved
    ? [
        `Your note (${opts.noteId}) has been approved and is now published.`,
        ``,
        `View it here: ${noteUrl}`,
      ].join("\n")
    : [
        `Your note (${opts.noteId}) was reviewed and was not published.`,
        ``,
        `If you have questions, reply to this email.`,
      ].join("\n");

  const htmlBody = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e5e9;">
  <tr><td style="background:#1e293b;padding:24px 32px;">
    <h1 style="margin:0;color:#ffffff;font-size:20px;">${isApproved ? "✅ Note Published" : "Note Update"}</h1>
  </td></tr>
  <tr><td style="padding:24px 32px;">
    <p style="margin:0 0 12px;font-size:14px;color:#333;">
      ${isApproved
        ? "Your note has been approved and is now live!"
        : "Your note was reviewed and was not published at this time."}
    </p>
    <p style="margin:0;font-size:13px;color:#888;">Submission ID: <code style="background:#f0f0f0;padding:2px 6px;border-radius:4px;">${opts.noteId}</code></p>
    ${isApproved ? `<p style="margin:16px 0 0;"><a href="${noteUrl}" style="display:inline-block;background:#3b82f6;color:white;padding:10px 24px;border-radius:8px;text-decoration:none;font-size:14px;">View your note</a></p>` : ""}
  </td></tr>
  <tr><td style="background:#f8f9fa;padding:16px 32px;border-top:1px solid #e2e5e9;">
    <p style="margin:0;font-size:12px;color:#888;">If you have questions, reply to this email.</p>
  </td></tr>
</table>
</td></tr></table></body></html>`;

  const info = await transporter.sendMail({
    from: `"Mohamed Ali Hamed" <${process.env.GMAIL_USER}>`,
    to: opts.to,
    subject,
    text: textBody,
    html: htmlBody,
  });

  return info.messageId;
}
