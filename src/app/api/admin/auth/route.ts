// ═══════════════════════════════════════════
// Admin Auth Route — Login / Logout
// ═══════════════════════════════════════════

import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  createAdminSessionToken,
  verifyAdminSecret,
} from "@/lib/admin-auth";
import { checkAdminLoginRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const rateCheck = await checkAdminLoginRateLimit(ip);
  if (!rateCheck.allowed) {
    const retryMin = Math.ceil((rateCheck.retryAfterSeconds || 900) / 60);
    return NextResponse.json(
      {
        success: false,
        error: `Too many login attempts. Please try again in ${retryMin} minute${retryMin === 1 ? "" : "s"}.`,
      },
      { status: 429 }
    );
  }

  let secret = "";
  try {
    const body = await request.json();
    if (typeof body?.secret === "string") {
      secret = body.secret;
    }
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  if (!verifyAdminSecret(secret)) {
    return NextResponse.json(
      { success: false, error: "Invalid admin secret." },
      { status: 401 }
    );
  }

  const token = createAdminSessionToken();
  const res = NextResponse.json({ success: true });
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

