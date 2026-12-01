import type { Metadata } from "next";
import { connection } from "next/server";
import { isAdminSessionValid } from "@/lib/admin-auth";
import { lectures } from "@/data/lectures";
import AdminNotesClient from "@/components/admin/AdminNotesClient";

export const metadata: Metadata = {
  title: "Admin — Notes",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default async function AdminNotesPage() {
  await connection();
  const isAuthed = await isAdminSessionValid();

  const lectureTitles: Record<string, string> = {};
  for (const l of lectures) {
    lectureTitles[l.id] = l.title;
  }

  return (
    <AdminNotesClient
      initialAuthenticated={isAuthed}
      lectureTitles={lectureTitles}
    />
  );
}

