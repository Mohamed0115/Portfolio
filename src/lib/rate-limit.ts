// ═══════════════════════════════════════════
// Basic In-Memory Rate Limiter
// ═══════════════════════════════════════════
//
// Provides basic anti-abuse protection within a single serverless
// instance. State resets on cold starts — for persistent rate
// limiting use Upstash Redis (Phase 2).

interface Entry {
  timestamps: number[];
}

// ─── Per-IP rate limit (submissions) ─────

const ipStore = new Map<string, Entry>();
const IP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const IP_MAX_REQUESTS = 5;

export function checkRateLimit(ip: string): {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  const entry = ipStore.get(ip);
  const timestamps = (entry?.timestamps || []).filter(
    (t) => now - t < IP_WINDOW_MS
  );

  if (timestamps.length >= IP_MAX_REQUESTS) {
    const retryAfterMs = IP_WINDOW_MS - (now - timestamps[0]);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  timestamps.push(now);
  ipStore.set(ip, { timestamps });
  cleanup(ipStore, IP_WINDOW_MS);

  return { allowed: true, remaining: IP_MAX_REQUESTS - timestamps.length };
}

// ─── Per-email rate limit (confirmations) ─

const emailStore = new Map<string, Entry>();
const EMAIL_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const EMAIL_MAX_SENDS = 2;

export function checkEmailRateLimit(email: string): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  const key = email.toLowerCase().trim();
  const entry = emailStore.get(key);
  const timestamps = (entry?.timestamps || []).filter(
    (t) => now - t < EMAIL_WINDOW_MS
  );

  if (timestamps.length >= EMAIL_MAX_SENDS) {
    const retryAfterMs = EMAIL_WINDOW_MS - (now - timestamps[0]);
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  timestamps.push(now);
  emailStore.set(key, { timestamps });
  cleanup(emailStore, EMAIL_WINDOW_MS);

  return { allowed: true };
}

// ─── Shared cleanup ─────────────────────

function cleanup(store: Map<string, Entry>, windowMs: number) {
  if (store.size > 500) {
    const now = Date.now();
    for (const [key, val] of store.entries()) {
      const fresh = val.timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) store.delete(key);
      else store.set(key, { timestamps: fresh });
    }
  }
}
