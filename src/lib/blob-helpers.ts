// ═══════════════════════════════════════════
// Blob Helpers — validation, cleanup, tracking
// ═══════════════════════════════════════════

import { del } from "@vercel/blob";
import { redis } from "./redis";

const BLOB_DOMAIN = "public.blob.vercel-storage.com";

/** Check if a URL belongs to our own Vercel Blob store */
export function isOwnBlobUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.hostname.endsWith(BLOB_DOMAIN) && u.protocol === "https:";
  } catch {
    return false;
  }
}

/** Extract all image src URLs from HTML */
export function extractImageUrls(html: string): string[] {
  const urls: string[] = [];
  const re = /<img[^>]*\ssrc="([^"]+)"/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (m[1]) urls.push(m[1]);
  }
  return urls;
}

/** Validate magic bytes of an image at a Blob URL */
export async function validateImageMagicBytes(
  blobUrl: string
): Promise<string | null> {
  try {
    const res = await fetch(blobUrl, { headers: { Range: "bytes=0-15" } });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());

    // JPEG
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
      return "image/jpeg";
    // PNG
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
      return "image/png";
    // GIF87a / GIF89a
    if (
      buf[0] === 0x47 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x38 &&
      (buf[4] === 0x37 || buf[4] === 0x39) &&
      buf[5] === 0x61
    )
      return "image/gif";
    // WebP (RIFF....WEBP)
    if (
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    )
      return "image/webp";

    return null;
  } catch {
    return null;
  }
}

/** Delete blob files by URL */
export async function deleteBlobUrls(urls: string[]): Promise<void> {
  if (urls.length === 0) return;
  try {
    await del(urls);
    console.log(`[blob] Deleted ${urls.length} blob(s)`);
  } catch (err) {
    console.error(`[blob] Failed to delete blobs:`, err);
  }
}

/** Record a blob upload for orphan tracking (expires in 25 h) */
export async function recordBlobUpload(url: string): Promise<void> {
  await redis.set(`blob:up:${url}`, Date.now(), { ex: 90000 });
}

/** Mark blob as attached to a note (removes orphan tracker) */
export async function markBlobAttached(url: string): Promise<void> {
  await redis.del(`blob:up:${url}`);
}

/** Find orphan blobs (uploaded > 24 h ago and never attached) */
export async function getOrphanBlobs(): Promise<string[]> {
  const orphans: string[] = [];
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  let cursor = 0;
  do {
    const [next, keys] = await redis.scan(cursor, {
      match: "blob:up:*",
      count: 100,
    });
    cursor = typeof next === "string" ? parseInt(next, 10) : next;
    for (const key of keys) {
      const ts = await redis.get<number>(key as string);
      if (ts && ts < cutoff) {
        orphans.push((key as string).replace("blob:up:", ""));
      }
    }
  } while (cursor !== 0);
  return orphans;
}

