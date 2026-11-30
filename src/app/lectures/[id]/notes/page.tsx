"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { lectures } from "@/data/lectures";
import { getNotesForLecture } from "@/data/notes";
import NoteCard from "@/components/notes/NoteCard";
import NoteSubmitForm from "@/components/notes/NoteSubmitForm";
import NotesToc from "@/components/notes/NotesToc";
import {
  ArrowLeft,
  Plus,
  StickyNote,
  BookOpen,
  MessageSquarePlus,
} from "lucide-react";

export default function NotesPage() {
  const params = useParams();
  const router = useRouter();
  const lectureId = params.id as string;

  const lecture = useMemo(
    () => lectures.find((l) => l.id === lectureId),
    [lectureId]
  );
  const notes = useMemo(() => getNotesForLecture(lectureId), [lectureId]);
  const [showForm, setShowForm] = useState(false);

  if (!lecture) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-text-primary mb-4">
            Lecture not found
          </h1>
          <Link
            href="/lectures"
            className="text-accent hover:text-accent-hover transition-colors"
          >
            ← Back to Lectures
          </Link>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen"
    >
      {/* ─── Hero Header ─── */}
      <div className="bg-bg-secondary border-b border-border relative overflow-hidden">
        {/* Subtle accent glow background */}
        <div
          className="absolute inset-0 opacity-5"
          style={{
            background: `radial-gradient(ellipse at 50% 0%, var(--accent-primary), transparent 70%)`,
          }}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14 relative z-10">
          {/* Back navigation */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Link
              href="/lectures"
              className="inline-flex items-center gap-2 text-text-muted hover:text-accent transition-colors text-sm mb-6 group"
            >
              <ArrowLeft
                size={16}
                className="group-hover:-translate-x-1 transition-transform"
              />
              Back to Lectures
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex items-center gap-2 mb-2">
              <StickyNote size={16} className="text-accent" />
              <p className="text-accent text-sm font-semibold uppercase tracking-wider">
                Lecture Notes
              </p>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold font-[family-name:var(--font-poppins)] text-text-primary mb-2">
              {lecture.title}
            </h1>
            <p className="text-text-secondary max-w-2xl text-sm">
              {lecture.description}
            </p>

            {/* Stats */}
            <div className="flex items-center gap-4 mt-4">
              <span className="flex items-center gap-1.5 text-xs text-text-muted">
                <BookOpen size={14} />
                {notes.length} {notes.length === 1 ? "note" : "notes"}
              </span>
              {lecture.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 text-[10px] rounded-full bg-bg-primary text-text-muted border border-border"
                >
                  {tag}
                </span>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* ─── Main Content ─── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex gap-8 items-start">
          {/* Notes Column */}
          <div className="flex-1 min-w-0">
            {/* Add note button */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mb-8"
            >
              <AnimatePresence mode="wait">
                {showForm ? (
                  <motion.div
                    key="form"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                  >
                    <NoteSubmitForm
                      lectureId={lectureId}
                      onClose={() => setShowForm(false)}
                    />
                  </motion.div>
                ) : (
                  <motion.button
                    key="button"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowForm(true)}
                    className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-2xl border-2 border-dashed border-border bg-bg-card/50 text-text-muted hover:text-accent hover:border-accent hover:bg-accent-subtle/30 transition-all group"
                  >
                    <MessageSquarePlus
                      size={20}
                      className="group-hover:scale-110 transition-transform"
                    />
                    <span className="text-sm font-medium">
                      Add a note to this lecture
                    </span>
                  </motion.button>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Notes list */}
            {notes.length > 0 ? (
              <div className="space-y-6">
                {notes.map((note, idx) => (
                  <NoteCard key={note.id} note={note} index={idx} />
                ))}
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="text-center py-20"
              >
                <div className="w-20 h-20 rounded-full bg-bg-card flex items-center justify-center mx-auto mb-4 border border-border">
                  <StickyNote size={32} className="text-text-muted" />
                </div>
                <h3 className="text-lg font-semibold text-text-primary font-[family-name:var(--font-poppins)] mb-2">
                  No notes yet
                </h3>
                <p className="text-text-secondary text-sm max-w-md mx-auto mb-6">
                  Be the first to add a note to this lecture! Notes help
                  everyone learn better by sharing additional insights,
                  corrections, and resources.
                </p>
                <button
                  onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
                >
                  <Plus size={18} />
                  Add the first note
                </button>
              </motion.div>
            )}
          </div>

          {/* TOC Sidebar */}
          <NotesToc notes={notes} />
        </div>
      </div>
    </motion.div>
  );
}

