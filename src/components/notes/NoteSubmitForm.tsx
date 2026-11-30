"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { defaultAvatars } from "@/data/notes";
import {
  X,
  Send,
  CheckCircle,
  AlertCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import NoteEditor from "./NoteEditor";

interface NoteSubmitFormProps {
  lectureId: string;
  onClose: () => void;
}

export default function NoteSubmitForm({
  lectureId,
  onClose,
}: NoteSubmitFormProps) {
  const [heading, setHeading] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [authorEmail, setAuthorEmail] = useState("");
  const [authorLinkedin, setAuthorLinkedin] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState(0);
  const [contentLang, setContentLang] = useState<"en" | "ar">("en");
  const [translationNote, setTranslationNote] = useState<
    "owner-will-translate" | "self-translated" | "none"
  >("owner-will-translate");

  // TipTap editor HTML content
  const [contentHtml, setContentHtml] = useState("");
  const [translationHtml, setTranslationHtml] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);

  // ─── Submit ───────────────────────────────

  const handleSubmit = async () => {
    if (!authorName.trim() || !authorEmail.trim() || !contentHtml.trim()) return;

    setSubmitting(true);
    setResult(null);

    try {
      const res = await fetch("/api/notes/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lectureId,
          heading,
          contentHtml,
          authorName,
          authorEmail,
          authorLinkedin: authorLinkedin || null,
          defaultAvatarIndex: selectedAvatar,
          contentLanguage: contentLang,
          translationNote,
          translationHtml:
            translationNote === "self-translated" ? translationHtml : null,
        }),
      });

      const data = await res.json();
      setResult({
        success: data.success,
        message: data.message || data.errors?.[0] || "Something went wrong.",
      });
    } catch {
      setResult({ success: false, message: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Render ───────────────────────────────

  if (result?.success) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-2xl bg-bg-card border border-border p-8 text-center"
      >
        <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4">
          <CheckCircle size={32} className="text-green-500" />
        </div>
        <h3 className="text-lg font-semibold text-text-primary font-[family-name:var(--font-poppins)] mb-2">
          Note Submitted!
        </h3>
        <p className="text-text-secondary text-sm mb-6">{result.message}</p>
        <button
          onClick={onClose}
          className="px-6 py-2.5 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
        >
          Done
        </button>
      </motion.div>
    );
  }

  return (
    <div className="rounded-2xl bg-bg-card border border-border overflow-hidden">
      {/* Form Header */}
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <h3 className="text-base font-semibold text-text-primary font-[family-name:var(--font-poppins)]">
          Add a Note
        </h3>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-primary transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6 space-y-5">
        {/* Author Info */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">
                Name *
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">
                Email *
              </label>
              <input
                type="email"
                value={authorEmail}
                onChange={(e) => setAuthorEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-muted mb-1.5">
              LinkedIn (optional)
            </label>
            <input
              type="url"
              value={authorLinkedin}
              onChange={(e) => setAuthorLinkedin(e.target.value)}
              placeholder="https://linkedin.com/in/..."
              className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
            />
          </div>

          {/* Avatar Selection */}
          <div>
            <label className="block text-xs font-medium text-text-muted mb-2">
              Choose an avatar
            </label>
            <div className="flex gap-2">
              {defaultAvatars.map((av) => (
                <button
                  key={av.id}
                  onClick={() => setSelectedAvatar(av.id)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-lg border-2 transition-all ${
                    selectedAvatar === av.id
                      ? "border-accent bg-accent-subtle scale-110"
                      : "border-border bg-bg-primary hover:border-border-hover"
                  }`}
                  title={av.name}
                >
                  {av.emoji}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Note Heading */}
        <div>
          <label className="block text-xs font-medium text-text-muted mb-1.5">
            Note Heading (optional — will be added by owner if left empty)
          </label>
          <input
            type="text"
            value={heading}
            onChange={(e) => setHeading(e.target.value)}
            placeholder="e.g. Important clarification about stress analysis..."
            className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
          />
        </div>

        {/* Language Selection */}
        <div className="flex items-center gap-4">
          <div>
            <label className="block text-xs font-medium text-text-muted mb-1.5">
              Content language
            </label>
            <div className="flex rounded-lg border border-border overflow-hidden">
              <button
                onClick={() => setContentLang("en")}
                className={`px-4 py-2 text-xs font-medium transition-colors ${
                  contentLang === "en"
                    ? "bg-accent text-white"
                    : "bg-bg-primary text-text-muted hover:text-text-secondary"
                }`}
              >
                English
              </button>
              <button
                onClick={() => setContentLang("ar")}
                className={`px-4 py-2 text-xs font-medium transition-colors ${
                  contentLang === "ar"
                    ? "bg-accent text-white"
                    : "bg-bg-primary text-text-muted hover:text-text-secondary"
                }`}
              >
                العربية
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-muted mb-1.5">
              Translation
            </label>
            <select
              value={translationNote}
              onChange={(e) =>
                setTranslationNote(
                  e.target.value as typeof translationNote
                )
              }
              className="px-3 py-2 rounded-lg bg-bg-primary border border-border text-text-primary text-xs outline-none focus:border-accent"
            >
              <option value="owner-will-translate">
                Owner will add translation
              </option>
              <option value="self-translated">
                I&apos;ll provide both languages
              </option>
              <option value="none">Single language only</option>
            </select>
          </div>
        </div>

        {/* TipTap Rich Text Editor — Main Content */}
        <div>
          <label className="block text-xs font-medium text-text-muted mb-2">
            Content
          </label>
          <NoteEditor
            content=""
            onChange={setContentHtml}
            placeholder={
              contentLang === "ar"
                ? "أكتب الملاحظة هنا... يمكنك إضافة صور وفيديوهات"
                : "Write your note here... You can add images and videos"
            }
            dir={contentLang === "ar" ? "rtl" : "ltr"}
          />
        </div>

        {/* Self-Translation Section */}
        {translationNote === "self-translated" && (
          <div>
            <button
              onClick={() => setShowTranslation(!showTranslation)}
              className="flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-hover transition-colors"
            >
              {showTranslation ? (
                <ChevronUp size={16} />
              ) : (
                <ChevronDown size={16} />
              )}
              {contentLang === "en"
                ? "الترجمة العربية"
                : "English Translation"}
            </button>

            <AnimatePresence>
              {showTranslation && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3"
                >
                  <NoteEditor
                    content=""
                    onChange={setTranslationHtml}
                    placeholder={
                      contentLang === "en"
                        ? "أكتب الترجمة العربية هنا..."
                        : "Write the English translation here..."
                    }
                    dir={contentLang === "en" ? "rtl" : "ltr"}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Error message */}
        {result && !result.success && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-red-500/10 text-red-400 text-sm">
            <AlertCircle size={16} />
            {result.message}
          </div>
        )}

        {/* Submit */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg text-text-secondary text-sm font-medium hover:text-text-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={
              submitting || !authorName.trim() || !authorEmail.trim() || !contentHtml.trim()
            }
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Send size={16} />
                Submit Note
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
