"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Note } from "@/data/notes";
import NoteAuthorBadge from "./NoteAuthorBadge";
import NoteContentRenderer from "./NoteContentRenderer";
import LanguageToggle from "./LanguageToggle";
import { AlertCircle } from "lucide-react";

interface NoteCardProps {
  note: Note;
  index: number;
}

export default function NoteCard({ note, index }: NoteCardProps) {
  const [lang, setLang] = useState<"en" | "ar">(
    note.contentEn.length > 0 ? "en" : "ar"
  );

  const hasEnglish = note.contentEn.length > 0;
  const hasArabic = note.contentAr !== null && note.contentAr.length > 0;
  const currentContent =
    lang === "ar" && hasArabic ? note.contentAr! : note.contentEn;
  const activeHeading =
    lang === "ar"
      ? note.headingAr?.trim() || note.heading
      : note.heading;
  const showArabicPending =
    note.translationNote === "owner-will-translate" && hasEnglish && !hasArabic;
  const showEnglishPending =
    note.translationNote === "owner-will-translate" && hasArabic && !hasEnglish;

  return (
    <motion.article
      id={`note-${note.id}`}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.1, ease: "easeOut" }}
      className="group"
    >
      <div className="rounded-2xl bg-bg-card border border-border overflow-hidden transition-all duration-300 hover:border-border-hover hover:shadow-lg hover:shadow-accent-glow/5">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-border">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              {activeHeading && (
                <h2
                  id={`heading-${note.id}`}
                  dir="auto"
                  className="text-lg font-semibold text-text-primary font-[family-name:var(--font-poppins)] mb-3"
                >
                  {activeHeading}
                </h2>
              )}
              <NoteAuthorBadge
                authorName={note.authorName}
                authorEmail={note.authorEmail}
                authorLinkedin={note.authorLinkedin}
                authorPhoto={note.authorPhoto}
                defaultAvatarIndex={note.defaultAvatarIndex}
                createdAt={note.createdAt}
              />
            </div>

            {/* Per-note language toggle */}
            <div className="shrink-0 pt-1">
              <LanguageToggle
                hasArabic={hasArabic}
                hasEnglish={hasEnglish}
                currentLang={lang}
                onToggle={setLang}
                compact
              />
            </div>
          </div>
        </div>

        {/* Content with animated language switch */}
        <div className="px-6 py-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={lang}
              initial={{ opacity: 0, x: lang === "ar" ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: lang === "ar" ? 20 : -20 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
            >
              <NoteContentRenderer
                content={currentContent}
                isArabic={lang === "ar"}
              />
            </motion.div>
          </AnimatePresence>

          {/* Translation pending notice */}
          {showArabicPending && lang === "en" && (
            <div className="mt-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-accent-subtle text-accent text-xs">
              <AlertCircle size={14} />
              <span>Arabic translation will be added soon.</span>
            </div>
          )}
          {showEnglishPending && lang === "ar" && (
            <div className="mt-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-accent-subtle text-accent text-xs">
              <AlertCircle size={14} />
              <span>English translation will be added soon.</span>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}
