"use client";

import { useState, useCallback } from "react";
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
  Download,
  Copy,
  Check,
} from "lucide-react";
import NoteEditor from "./NoteEditor";

interface NoteSubmitFormProps {
  lectureId: string;
  onClose: () => void;
}

interface SubmissionReceipt {
  submissionId: string;
  timestamp: string;
  confirmationSent: boolean;
  heading: string;
  authorName: string;
  authorEmail: string;
  contentLanguage: string;
  translationNote: string;
  contentHtml: string;
  translationHtml: string;
}

// ─── Helpers ─────────────────────────────

/** Strip HTML tags for plain-text receipt. */
function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<div[^>]*data-video-embed[^>]*>[\s\S]*?<iframe[^>]*src="([^"]*)"[^>]*>[\s\S]*?<\/iframe>[\s\S]*?<\/div>/gi,
      (_m, url: string) => {
        const yt = url.match(/youtube\.com\/embed\/([^?&#]+)/);
        if (yt) return `Video: https://www.youtube.com/watch?v=${yt[1]}\n`;
        const vim = url.match(/player\.vimeo\.com\/video\/(\d+)/);
        if (vim) return `Video: https://vimeo.com/${vim[1]}\n`;
        return `Video: ${url}\n`;
      })
    .replace(/<img[^>]*src="data:[^"]*"[^>]*\/?>/gi, "[Image]\n")
    .replace(/<img[^>]*src="(https:\/\/[^"]*public\.blob\.vercel-storage\.com[^"]*)"[^>]*\/?>/gi,
      (_m, url: string) => `[Image: ${url}]\n`)
    .replace(/<img[^>]*>/gi, "[Image]\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Replace video embeds with plain-text URLs for on-screen receipt. */
function replaceVideoEmbedsForDisplay(html: string): string {
  return html.replace(
    /<div[^>]*data-video-embed[^>]*>[\s\S]*?<iframe[^>]*src="([^"]*)"[^>]*>[\s\S]*?<\/iframe>[\s\S]*?<\/div>/gi,
    (_m, url: string) => {
      const yt = url.match(/youtube\.com\/embed\/([^?&#]+)/);
      if (yt) return `<p style="color:#3b82f6;">Video: https://www.youtube.com/watch?v=${yt[1]}</p>`;
      const vim = url.match(/player\.vimeo\.com\/video\/(\d+)/);
      if (vim) return `<p style="color:#3b82f6;">Video: https://vimeo.com/${vim[1]}</p>`;
      return `<p style="color:#3b82f6;">Video: ${url}</p>`;
    }
  );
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

  // Honeypot — invisible to humans, bots fill it
  const [honeypot, setHoneypot] = useState("");

  // TipTap editor HTML content
  const [contentHtml, setContentHtml] = useState("");
  const [translationHtml, setTranslationHtml] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [copied, setCopied] = useState(false);

  // Track active image uploads from both editors
  const [contentUploading, setContentUploading] = useState(0);
  const [translationUploading, setTranslationUploading] = useState(0);
  const totalUploading = contentUploading + translationUploading;

  // ─── Build plain-text for download ────────

  const buildReceiptText = useCallback((r: SubmissionReceipt): string => {
    const lines = [
      "═══════════════════════════════════════════",
      "         NOTE SUBMISSION RECEIPT",
      "═══════════════════════════════════════════",
      "",
      `Submission ID:  ${r.submissionId}`,
      `Submitted:      ${r.timestamp}`,
      `Author:         ${r.authorName || "Anonymous"}`,
      r.authorEmail ? `Email:          ${r.authorEmail}` : "",
      `Lecture:        ${lectureId}`,
      `Heading:        ${r.heading || "(none)"}`,
      `Language:       ${r.contentLanguage === "en" ? "English" : "Arabic"}`,
      `Translation:    ${r.translationNote}`,
      "",
      "───────────────────────────────────────────",
      "CONTENT:",
      "───────────────────────────────────────────",
      "",
      stripHtml(r.contentHtml),
    ];

    if (r.translationHtml) {
      lines.push(
        "",
        "───────────────────────────────────────────",
        "TRANSLATION:",
        "───────────────────────────────────────────",
        "",
        stripHtml(r.translationHtml)
      );
    }

    lines.push(
      "",
      "═══════════════════════════════════════════",
      "This receipt is your proof of submission.",
      "Your note is under review.",
      "═══════════════════════════════════════════"
    );

    return lines.filter((l) => l !== undefined).join("\n");
  }, [lectureId]);

  // ─── Download handler ─────────────────────

  const handleDownload = useCallback(() => {
    if (!receipt) return;
    const text = buildReceiptText(receipt);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${receipt.submissionId}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [receipt, buildReceiptText]);

  // ─── Copy ID to clipboard ────────────────

  const handleCopyId = useCallback(() => {
    if (!receipt) return;
    navigator.clipboard.writeText(receipt.submissionId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [receipt]);

  // ─── Submit ───────────────────────────────

  const handleSubmit = async () => {
    if (!contentHtml.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/notes/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lectureId,
          heading,
          contentHtml,
          authorName: authorName.trim() || "Anonymous",
          authorEmail: authorEmail.trim() || null,
          authorLinkedin: authorLinkedin || null,
          defaultAvatarIndex: selectedAvatar,
          contentLanguage: contentLang,
          translationNote,
          translationHtml:
            translationNote === "self-translated" ? translationHtml : null,
          _honeypot: honeypot,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setReceipt({
          submissionId: data.submissionId,
          timestamp: data.timestamp,
          confirmationSent: data.confirmationSent,
          heading,
          authorName: authorName.trim() || "Anonymous",
          authorEmail: authorEmail.trim(),
          contentLanguage: contentLang,
          translationNote,
          contentHtml,
          translationHtml:
            translationNote === "self-translated" ? translationHtml : "",
        });
      } else {
        setError(data.errors?.[0] || data.message || "Something went wrong.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Receipt View ─────────────────────────

  if (receipt) {
    const displayHtml = replaceVideoEmbedsForDisplay(receipt.contentHtml);
    const displayTranslation = receipt.translationHtml
      ? replaceVideoEmbedsForDisplay(receipt.translationHtml)
      : null;

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-2xl bg-bg-card border border-border overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center">
              <CheckCircle size={20} className="text-green-500" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-text-primary font-[family-name:var(--font-poppins)]">
                Note Submitted!
              </h3>
              <p className="text-xs text-text-muted">
                Your note is under review.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-primary transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Meta info */}
          <div className="rounded-lg bg-bg-primary border border-border p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-muted">
                Submission ID
              </span>
              <div className="flex items-center gap-2">
                <code className="text-sm font-mono text-accent bg-accent-subtle px-2 py-0.5 rounded">
                  {receipt.submissionId}
                </code>
                <button
                  onClick={handleCopyId}
                  className="p-1 rounded text-text-muted hover:text-text-primary transition-colors"
                  title="Copy ID"
                >
                  {copied ? (
                    <Check size={14} className="text-green-500" />
                  ) : (
                    <Copy size={14} />
                  )}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-muted">
                Submitted
              </span>
              <span className="text-sm text-text-secondary">
                {new Date(receipt.timestamp).toLocaleString("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "medium",
                  timeZone: "UTC",
                })}{" "}
                UTC
              </span>
            </div>
            {receipt.authorEmail && receipt.confirmationSent && (
              <p className="text-xs text-text-muted pt-1">
                ✉ A confirmation was sent to {receipt.authorEmail}
              </p>
            )}
            {receipt.authorEmail && !receipt.confirmationSent && (
              <p className="text-xs text-text-muted pt-1">
                ℹ Confirmation email was rate-limited or could not be sent.
              </p>
            )}
          </div>

          {/* Submission copy */}
          <div className="space-y-3">
            {receipt.heading && (
              <div>
                <span className="text-xs font-medium text-text-muted">
                  Heading
                </span>
                <p className="text-sm text-text-primary font-medium mt-0.5">
                  {receipt.heading}
                </p>
              </div>
            )}

            <div>
              <span className="text-xs font-medium text-text-muted">
                Language:{" "}
                {receipt.contentLanguage === "en" ? "English" : "Arabic"}
              </span>
            </div>

            <div>
              <span className="text-xs font-medium text-text-muted block mb-2">
                Content
              </span>
              <div
                className="prose prose-sm max-w-none text-text-secondary rounded-lg bg-bg-secondary border border-border p-4 overflow-auto max-h-80"
                dir={receipt.contentLanguage === "ar" ? "rtl" : "ltr"}
                dangerouslySetInnerHTML={{ __html: displayHtml }}
              />
            </div>

            {displayTranslation && (
              <div>
                <span className="text-xs font-medium text-text-muted block mb-2">
                  Translation (
                  {receipt.contentLanguage === "en" ? "Arabic" : "English"})
                </span>
                <div
                  className="prose prose-sm max-w-none text-text-secondary rounded-lg bg-bg-secondary border border-border p-4 overflow-auto max-h-60"
                  dir={receipt.contentLanguage === "en" ? "rtl" : "ltr"}
                  dangerouslySetInnerHTML={{ __html: displayTranslation }}
                />
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={handleDownload}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-border text-text-secondary text-sm font-medium hover:text-text-primary hover:border-border-hover transition-colors"
            >
              <Download size={16} />
              Download copy
            </button>
            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // ─── Form View ────────────────────────────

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
        {/* Honeypot — hidden from humans, traps bots */}
        <div
          aria-hidden="true"
          style={{ position: "absolute", left: "-9999px", top: "-9999px" }}
        >
          <label htmlFor="website">Website</label>
          <input
            id="website"
            name="website"
            type="text"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        {/* Author Info */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">
                Name
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder='Your name (or leave empty for "Anonymous")'
                className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={authorEmail}
                onChange={(e) => setAuthorEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
              />
              <p className="text-xs text-text-muted mt-1">
                Optional. Used only so I can contact you about this note.
              </p>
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
            onUploadStateChange={setContentUploading}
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
                    onUploadStateChange={setTranslationUploading}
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
        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-red-500/10 text-red-400 text-sm">
            <AlertCircle size={16} />
            {error}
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
            disabled={submitting || !contentHtml.trim() || totalUploading > 0}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Submitting...
              </>
            ) : totalUploading > 0 ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Uploading {totalUploading} image{totalUploading > 1 ? "s" : ""}…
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
