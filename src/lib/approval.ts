// ═══════════════════════════════════════════
// HMAC Approval Tokens
// ═══════════════════════════════════════════

import crypto from "crypto";

const TOKEN_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getSecret(): string {
  const s = process.env.APPROVAL_SECRET;
  if (!s) throw new Error("APPROVAL_SECRET env var is not set");
  return s;
}

export function generateApprovalToken(
  noteId: string,
  action: "approve" | "reject"
): string {
  const expires = Date.now() + TOKEN_EXPIRY_MS;
  const payload = `${noteId}:${action}:${expires}`;
  const hmac = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  return Buffer.from(
    JSON.stringify({ noteId, action, expires, hmac })
  ).toString("base64url");
}

export function verifyApprovalToken(token: string): {
  valid: boolean;
  noteId?: string;
  action?: "approve" | "reject";
  error?: string;
} {
  try {
    const parsed = JSON.parse(Buffer.from(token, "base64url").toString());
    const { noteId, action, expires, hmac } = parsed;

    if (!noteId || !action || !expires || !hmac) {
      return { valid: false, error: "Invalid token format" };
    }
    if (Date.now() > expires) {
      return { valid: false, error: "Token has expired" };
    }

    const payload = `${noteId}:${action}:${expires}`;
    const expected = crypto
      .createHmac("sha256", getSecret())
      .update(payload)
      .digest("hex");

    if (
      !crypto.timingSafeEqual(Buffer.from(hmac, "hex"), Buffer.from(expected, "hex"))
    ) {
      return { valid: false, error: "Invalid token signature" };
    }

    return { valid: true, noteId, action };
  } catch {
    return { valid: false, error: "Invalid token" };
  }
}

