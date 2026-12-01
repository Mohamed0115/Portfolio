// ═══════════════════════════════════════════
// Cron: Cleanup orphan blobs (runs daily at 3 AM)
// ═══════════════════════════════════════════

import { getOrphanBlobs, deleteBlobUrls } from "@/lib/blob-helpers";
import { redis } from "@/lib/redis";

export async function GET(request: Request) {
  // Auth: Vercel cron sends CRON_SECRET, or allow ADMIN_SECRET
  const auth = request.headers.get("authorization");
  const adminSecret = request.headers.get("x-admin-secret");
  const cronSecret = process.env.CRON_SECRET;

  const isVercelCron = cronSecret && auth === `Bearer ${cronSecret}`;
  const isAdmin =
    process.env.ADMIN_SECRET &&
    adminSecret === process.env.ADMIN_SECRET;

  if (!isVercelCron && !isAdmin) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  console.log("[cron/cleanup] Starting orphan blob cleanup...");

  const orphans = await getOrphanBlobs();

  if (orphans.length === 0) {
    console.log("[cron/cleanup] No orphans found");
    return Response.json({ cleaned: 0 });
  }

  // Delete the blobs
  await deleteBlobUrls(orphans);

  // Remove the Redis tracking keys
  const pipeline = redis.pipeline();
  for (const url of orphans) {
    pipeline.del(`blob:up:${url}`);
  }
  await pipeline.exec();

  console.log(`[cron/cleanup] Cleaned up ${orphans.length} orphan blob(s)`);

  return Response.json({ cleaned: orphans.length });
}

