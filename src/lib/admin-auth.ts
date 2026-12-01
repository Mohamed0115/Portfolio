// ═══════════════════════════════════════════
// Admin Authentication — Signed HttpOnly Cookie + Header
// ═══════════════════════════════════════════

import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours

function getAdminSecret(): string | null {
  return process.env.ADMIN_SECRET || null;
}

/** Constant-time string comparison via SHA-256 digests (length-independent). */
function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Verify a user-supplied secret against ADMIN_SECRET. */
export function verifyAdminSecret(candidate: string): boolean {
  const secret = getAdminSecret();
  if (!secret || !candidate) return false;
  return safeEqual(candidate, secret);
}

/** Create a signed session cookie value valid for 12 hours. */
export function createAdminSessionToken(): string {
  const secret = getAdminSecret();
  if (!secret) throw new Error("ADMIN_SECRET is not set");

  const payload = Buffer.from(
    JSON.stringify({
      exp: Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000,
      nonce: crypto.randomBytes(16).toString("hex"),
    })
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  return `${payload}.${sig}`;
}

/** Verify a signed session cookie value. */
export function verifyAdminSessionToken(token: string | undefined | null): boolean {
  const secret = getAdminSecret();
  if (!secret || !token) return false;

  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  if (!safeEqual(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { exp?: number };
    return typeof parsed.exp === "number" && Date.now() < parsed.exp;
  } catch {
    return false;
  }
}

/** Parse a specific cookie from a raw Cookie header. */
function getCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

/**
 * Authorize an API route request via either:
 * 1. `x-admin-secret` header (for curl / scripts), OR
 * 2. signed `admin_session` httpOnly cookie (for /admin/notes UI).
 */
export function isAdminRequest(request: Request): boolean {
  const headerSecret = request.headers.get("x-admin-secret");
  if (headerSecret && verifyAdminSecret(headerSecret)) {
    return true;
  }
  const cookieToken = getCookieFromHeader(
    request.headers.get("cookie"),
    ADMIN_COOKIE_NAME
  );
  return verifyAdminSessionToken(cookieToken);
}

/** Check admin session cookie in Server Components. */
export async function isAdminSessionValid(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

