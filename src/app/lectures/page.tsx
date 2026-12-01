import { connection } from "next/server";
import { getApprovedNoteCounts } from "@/lib/notes-store";
import LecturesPageClient from "@/components/lectures/LecturesPageClient";

export default async function LecturesPage() {
  // Ensure /lectures renders dynamically at request time (never stale in production)
  await connection();

  let redisCounts: Record<string, number> = {};
  try {
    redisCounts = await getApprovedNoteCounts();
  } catch (err) {
    console.error("[lectures/page] Failed to fetch Redis note counts:", err);
    // Graceful fallback: show static counts only
  }

  return <LecturesPageClient redisCounts={redisCounts} />;
}
