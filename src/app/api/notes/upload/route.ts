// ═══════════════════════════════════════════
// Blob Upload Token Endpoint
// ═══════════════════════════════════════════

import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { checkUploadRateLimit } from "@/lib/rate-limit";
import { recordBlobUpload } from "@/lib/blob-helpers";

/** Sanitize a filename to letters, numbers, dashes, dots only */
function sanitizeFilename(name: string): string {
  // Get extension
  const dotIdx = name.lastIndexOf(".");
  const ext = dotIdx > 0 ? name.slice(dotIdx).toLowerCase() : "";
  const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;

  // Keep only a-z, 0-9, dashes
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60); // cap length

  return `${clean || "image"}${ext}`;
}

export async function POST(request: Request): Promise<NextResponse> {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  // Rate limit
  const rateCheck = await checkUploadRateLimit(ip);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many uploads. Please try again later." },
      { status: 429 }
    );
  }

  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        // Build a unique pathname: notes/<random>-<sanitized-name>
        const originalName = pathname.split("/").pop() || "image";
        const sanitized = sanitizeFilename(originalName);
        const randomId = crypto.randomUUID().slice(0, 8);

        return {
          allowedContentTypes: [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif",
          ],
          maximumSizeInBytes: 5 * 1024 * 1024, // 5 MB
          pathname: `notes/${randomId}-${sanitized}`,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async ({ blob }) => {
        console.log(`[blob/upload] Completed: ${blob.url}`);
        await recordBlobUpload(blob.url);
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    console.error("[blob/upload] Error:", error);
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
}
