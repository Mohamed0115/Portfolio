// ═══════════════════════════════════════════
// Redis Rate Limiter  (Phase 2 — persistent)
// ═══════════════════════════════════════════

import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "./redis";

// Per-IP: 5 submissions per 15 minutes
const ipLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, "15 m"),
  prefix: "rl:ip",
});

// Per-email: 2 confirmation sends per hour
const emailLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(2, "1 h"),
  prefix: "rl:email",
});

// Per-IP: 10 blob uploads per 15 minutes
const uploadLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, "15 m"),
  prefix: "rl:upload",
});

// Per-IP: 5 admin login attempts per 15 minutes
const adminLoginLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, "15 m"),
  prefix: "rl:admin-login",
});

export async function checkRateLimit(
  ip: string
): Promise<{
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
}> {
  const r = await ipLimiter.limit(ip);
  return {
    allowed: r.success,
    remaining: r.remaining,
    retryAfterSeconds: r.success
      ? undefined
      : Math.ceil((r.reset - Date.now()) / 1000),
  };
}

export async function checkEmailRateLimit(
  email: string
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const r = await emailLimiter.limit(email.toLowerCase().trim());
  return {
    allowed: r.success,
    retryAfterSeconds: r.success
      ? undefined
      : Math.ceil((r.reset - Date.now()) / 1000),
  };
}

export async function checkUploadRateLimit(
  ip: string
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const r = await uploadLimiter.limit(ip);
  return {
    allowed: r.success,
    retryAfterSeconds: r.success
      ? undefined
      : Math.ceil((r.reset - Date.now()) / 1000),
  };
}

export async function checkAdminLoginRateLimit(
  ip: string
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const r = await adminLoginLimiter.limit(ip);
  return {
    allowed: r.success,
    retryAfterSeconds: r.success
      ? undefined
      : Math.ceil((r.reset - Date.now()) / 1000),
  };
}
