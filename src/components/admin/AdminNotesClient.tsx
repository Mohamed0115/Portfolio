"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import type { StoredNote } from "@/lib/notes-store";
import NoteEditor from "@/components/notes/NoteEditor";
import NoteContentRenderer from "@/components/notes/NoteContentRenderer";
import {
  Lock,
  LogOut,
  RefreshCw,
  ArrowLeft,
  Save,
  CheckCircle2,
  XCircle,
  Trash2,
  Loader2,
  ExternalLink,
  Languages,
  AlertCircle,
  Check,
  Database,
} from "lucide-react";

interface NoteSummary {
  id: string;
  lectureId: string;
  heading: string;
  translationHeading: string | null;
  authorName: string;
  authorEmail: string | null;
  contentLanguage: string;
  translationNote: string;
  hasTranslation: boolean;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  imageCount: number;
}

interface AdminNotesClientProps {
  initialAuthenticated: boolean;
  lectureTitles: Record<string, string>;
}

type StatusFilter = "all" | "pending" | "approved" | "rejected";

function statusBadgeClass(status: NoteSummary["status"]): string {
  switch (status) {
    case "approved":
      return "bg-green-500/15 text-green-400 border-green-500/30";
    case "rejected":
      return "bg-red-500/15 text-red-400 border-red-500/30";
    default:
      return "bg-amber-500/15 text-amber-400 border-amber-500/30";
  }
}

function formatUtc(iso: string): string {
  try {
    return (
      new Date(iso).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      }) + " UTC"
    );
  } catch {
    return iso;
  }
}

export default function AdminNotesClient({
  initialAuthenticated,
  lectureTitles,
}: AdminNotesClientProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [secretInput, setSecretInput] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // List state
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [listError, setListError] = useState<string | null>(null);
  const [rebuilding, setRebuilding] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Edit view state
  const [selectedNote, setSelectedNote] = useState<StoredNote | null>(null);
  const [loadingNote, setLoadingNote] = useState(false);
  const [editHeading, setEditHeading] = useState("");
  const [editTranslationHeading, setEditTranslationHeading] = useState("");
  const [editTranslationHtml, setEditTranslationHtml] = useState("");
  const [uploadingImages, setUploadingImages] = useState(0);
  const [busyAction, setBusyAction] = useState<
    null | "save" | "approve" | "reject" | "delete"
  >(null);

  const loadNotes = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await fetch("/api/admin/notes", { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setListError(data.error || "Failed to load notes.");
        return;
      }
      setNotes(data.notes || []);
    } catch {
      setListError("Network error while loading notes.");
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadNotes();
    }
  }, [authenticated, loadNotes]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secretInput.trim()) return;
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret: secretInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Authentication failed.");
        return;
      }
      setSecretInput("");
      setAuthenticated(true);
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setSelectedNote(null);
    setNotes([]);
  };

  const handleRebuildCounts = async () => {
    setRebuilding(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rebuild-counts" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Failed to rebuild counts." });
        return;
      }
      const total = Object.values(
        (data.counts || {}) as Record<string, number>
      ).reduce((a, b) => a + b, 0);
      setBanner({
        type: "success",
        text: `Rebuilt approved-note counters (${total} approved note${total === 1 ? "" : "s"}).`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error rebuilding counters." });
    } finally {
      setRebuilding(false);
    }
  };

  const openNote = async (id: string) => {
    setLoadingNote(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/notes/${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.note) {
        setBanner({ type: "error", text: data.error || "Could not load note." });
        return;
      }
      const n: StoredNote = data.note;
      setSelectedNote(n);
      setEditHeading(n.heading || "");
      setEditTranslationHeading(n.translationHeading || "");
      setEditTranslationHtml(n.translationHtml || "");
      setUploadingImages(0);
    } catch {
      setBanner({ type: "error", text: "Network error loading note." });
    } finally {
      setLoadingNote(false);
    }
  };

  const handlePatch = async (action?: "approve" | "reject") => {
    if (!selectedNote || uploadingImages > 0) return;
    setBusyAction(action || "save");
    setBanner(null);
    try {
      const res = await fetch(
        `/api/admin/notes/${encodeURIComponent(selectedNote.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            heading: editHeading,
            translationHeading: editTranslationHeading,
            translationHtml: editTranslationHtml,
            ...(action ? { action } : {}),
          }),
        }
      );
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Update failed." });
        return;
      }
      setSelectedNote(data.note);
      setEditHeading(data.note.heading || "");
      setEditTranslationHeading(data.note.translationHeading || "");
      setEditTranslationHtml(data.note.translationHtml || "");
      const msg =
        action === "approve"
          ? `Saved and approved${data.emailSent ? " (author notified)" : ""}.`
          : action === "reject"
          ? `Rejected${data.emailSent ? " (author notified)" : ""}.`
          : "Changes saved and page revalidated.";
      setBanner({ type: "success", text: msg });
      loadNotes();
    } catch {
      setBanner({ type: "error", text: "Network error saving changes." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (!selectedNote) return;
    if (
      !window.confirm(
        `Delete note ${selectedNote.id} permanently? This also removes its uploaded Blob images.`
      )
    ) {
      return;
    }
    setBusyAction("delete");
    setBanner(null);
    try {
      const res = await fetch("/api/admin/notes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId: selectedNote.id }),
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Delete failed." });
        return;
      }
      setSelectedNote(null);
      setBanner({
        type: "success",
        text: `Deleted ${data.deleted.id} (${data.deleted.blobsDeleted} blob(s) removed).`,
      });
      loadNotes();
    } catch {
      setBanner({ type: "error", text: "Network error deleting note." });
    } finally {
      setBusyAction(null);
    }
  };

  // ─── Login Screen ───────────────────────────────────────

  if (!authenticated) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl bg-bg-card border border-border p-6 space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-subtle flex items-center justify-center text-accent">
              <Lock size={20} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-text-primary font-[family-name:var(--font-poppins)]">
                Notes Admin
              </h1>
              <p className="text-xs text-text-muted">
                Enter your admin secret to continue.
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-secret"
              className="block text-xs font-medium text-text-muted mb-1.5"
            >
              Admin Secret
            </label>
            <input
              id="admin-secret"
              type="password"
              value={secretInput}
              onChange={(e) => setSecretInput(e.target.value)}
              placeholder="••••••••••••"
              autoFocus
              autoComplete="current-password"
              className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
            />
          </div>

          {loginError && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-red-500/10 text-red-400 text-xs">
              <AlertCircle size={15} className="shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loginLoading || !secretInput.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
          >
            {loginLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Signing in…
              </>
            ) : (
              "Sign In"
            )}
          </button>
        </form>
      </div>
    );
  }

  // ─── Edit View ──────────────────────────────────────────

  if (selectedNote) {
    const isOrigEnglish = selectedNote.contentLanguage === "en";
    const origLangLabel = isOrigEnglish ? "English" : "Arabic";
    const transLangLabel = isOrigEnglish ? "Arabic" : "English";
    const lectureTitle =
      lectureTitles[selectedNote.lectureId] || selectedNote.lectureId;
    const isBusy = busyAction !== null;

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedNote(null);
              setBanner(null);
            }}
            className="inline-flex items-center gap-2 text-sm text-text-muted hover:text-accent transition-colors"
          >
            <ArrowLeft size={16} />
            Back to all notes
          </button>

          <div className="flex items-center gap-2">
            <Link
              href={`/lectures/${selectedNote.lectureId}/notes`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs text-text-secondary hover:text-accent hover:border-accent transition-colors"
            >
              <ExternalLink size={13} />
              View lecture notes
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs text-text-muted hover:text-text-primary transition-colors"
            >
              <LogOut size={13} />
              Sign Out
            </button>
          </div>
        </div>

        {/* Metadata header */}
        <div className="rounded-2xl bg-bg-card border border-border p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${statusBadgeClass(
                  selectedNote.status
                )}`}
              >
                {selectedNote.status}
              </span>
              <code className="text-xs font-mono text-accent bg-accent-subtle px-2 py-0.5 rounded">
                {selectedNote.id}
              </code>
              <span className="text-xs text-text-muted">
                {formatUtc(selectedNote.createdAt)}
              </span>
            </div>
            <span className="text-xs text-text-muted">
              Original: <strong className="text-text-secondary">{origLangLabel}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-text-secondary pt-1">
            <div>
              <span className="text-text-muted">Lecture: </span>
              {lectureTitle}
            </div>
            <div>
              <span className="text-text-muted">Author: </span>
              {selectedNote.authorName}
              {selectedNote.authorEmail ? ` (${selectedNote.authorEmail})` : ""}
            </div>
            <div>
              <span className="text-text-muted">Translation mode: </span>
              {selectedNote.translationNote}
            </div>
          </div>
        </div>

        {banner && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm ${
              banner.type === "success"
                ? "bg-green-500/10 text-green-400 border border-green-500/20"
                : "bg-red-500/10 text-red-400 border border-red-500/20"
            }`}
          >
            {banner.type === "success" ? (
              <Check size={16} className="shrink-0" />
            ) : (
              <AlertCircle size={16} className="shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {/* Original Note Section */}
        <div className="rounded-2xl bg-bg-card border border-border p-6 space-y-4">
          <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
            Original Note ({origLangLabel})
          </h2>

          <div>
            <label
              htmlFor="edit-heading"
              className="block text-xs font-medium text-text-muted mb-1.5"
            >
              Heading ({origLangLabel})
            </label>
            <input
              id="edit-heading"
              type="text"
              dir="auto"
              maxLength={200}
              value={editHeading}
              onChange={(e) => setEditHeading(e.target.value)}
              placeholder="Add or edit heading..."
              className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-text-muted mb-1.5">
              Author&apos;s Body (read-only)
            </span>
            <div className="rounded-xl bg-bg-secondary border border-border p-4 max-h-96 overflow-y-auto">
              <NoteContentRenderer
                content={selectedNote.contentHtml}
                isArabic={!isOrigEnglish}
              />
            </div>
          </div>
        </div>

        {/* Translation Section */}
        <div className="rounded-2xl bg-bg-card border border-border p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Languages size={16} className="text-accent" />
            <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
              Translation ({transLangLabel})
            </h2>
          </div>

          <div>
            <label
              htmlFor="edit-translation-heading"
              className="block text-xs font-medium text-text-muted mb-1.5"
            >
              Translation Heading ({transLangLabel}, optional)
            </label>
            <input
              id="edit-translation-heading"
              type="text"
              dir="auto"
              maxLength={200}
              value={editTranslationHeading}
              onChange={(e) => setEditTranslationHeading(e.target.value)}
              placeholder={
                transLangLabel === "Arabic"
                  ? "أكتب العنوان بالعربية..."
                  : "Enter English translation heading..."
              }
              className="w-full px-3 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary text-sm outline-none focus:border-accent transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-muted mb-1.5">
              Translation Body ({transLangLabel} — supports mixed Arabic/English &amp; Blob images)
            </label>
            <NoteEditor
              key={selectedNote.id}
              content={selectedNote.translationHtml || ""}
              onChange={setEditTranslationHtml}
              onUploadStateChange={setUploadingImages}
              dir="auto"
              placeholder={
                transLangLabel === "Arabic"
                  ? "أكتب الترجمة العربية هنا..."
                  : "Write the English translation here..."
              }
            />
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleDelete}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm font-medium hover:bg-red-500/20 transition-colors disabled:opacity-50"
          >
            {busyAction === "delete" ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Trash2 size={15} />
            )}
            Delete Note
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handlePatch("reject")}
              disabled={isBusy || uploadingImages > 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-500/30 text-red-400 text-sm font-medium hover:bg-red-500/10 transition-colors disabled:opacity-50"
            >
              {busyAction === "reject" ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <XCircle size={15} />
              )}
              Reject
            </button>

            <button
              type="button"
              onClick={() => handlePatch()}
              disabled={isBusy || uploadingImages > 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-border bg-bg-card text-text-primary text-sm font-medium hover:border-accent hover:text-accent transition-colors disabled:opacity-50"
            >
              {busyAction === "save" || uploadingImages > 0 ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Save size={15} />
              )}
              {uploadingImages > 0
                ? `Uploading ${uploadingImages} image${uploadingImages > 1 ? "s" : ""}…`
                : "Save Changes"}
            </button>

            <button
              type="button"
              onClick={() => handlePatch("approve")}
              disabled={isBusy || uploadingImages > 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              {busyAction === "approve" ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <CheckCircle2 size={15} />
              )}
              {selectedNote.status === "approved"
                ? "Save & Keep Approved"
                : "Save & Approve"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── List View ──────────────────────────────────────────

  const counts = {
    all: notes.length,
    pending: notes.filter((n) => n.status === "pending").length,
    approved: notes.filter((n) => n.status === "approved").length,
    rejected: notes.filter((n) => n.status === "rejected").length,
  };

  const filtered =
    filter === "all" ? notes : notes.filter((n) => n.status === filter);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-[family-name:var(--font-poppins)] text-text-primary">
            Notes Admin
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Review, edit headings &amp; translations, approve, reject, or delete submitted notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRebuildCounts}
            disabled={rebuilding}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs text-text-secondary hover:text-accent hover:border-accent transition-colors disabled:opacity-50"
            title="Rebuild Redis approved-note counters from stored notes"
          >
            {rebuilding ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Database size={13} />
            )}
            Rebuild Counts
          </button>
          <button
            type="button"
            onClick={loadNotes}
            disabled={loadingList}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs text-text-secondary hover:text-accent hover:border-accent transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} className={loadingList ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs text-text-muted hover:text-text-primary transition-colors"
          >
            <LogOut size={13} />
            Sign Out
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["all", "pending", "approved", "rejected"] as StatusFilter[]).map(
          (tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                filter === tab
                  ? "bg-accent text-white"
                  : "bg-bg-card border border-border text-text-secondary hover:border-accent hover:text-accent"
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          )
        )}
      </div>

      {banner && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm ${
            banner.type === "success"
              ? "bg-green-500/10 text-green-400 border border-green-500/20"
              : "bg-red-500/10 text-red-400 border border-red-500/20"
          }`}
        >
          {banner.type === "success" ? (
            <Check size={16} className="shrink-0" />
          ) : (
            <AlertCircle size={16} className="shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {listError && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 text-red-400 text-sm">
          <AlertCircle size={16} />
          <span>{listError}</span>
        </div>
      )}

      {/* Notes Table / Cards */}
      {loadingList || loadingNote ? (
        <div className="flex items-center justify-center py-20 text-text-muted gap-2 text-sm">
          <Loader2 size={18} className="animate-spin text-accent" />
          <span>{loadingNote ? "Loading note…" : "Loading notes…"}</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-bg-card border border-border py-16 text-center text-sm text-text-muted">
          No {filter === "all" ? "" : `${filter} `}notes found.
        </div>
      ) : (
        <div className="rounded-2xl bg-bg-card border border-border divide-y divide-border overflow-hidden">
          {filtered.map((n) => (
            <div
              key={n.id}
              onClick={() => openNote(n.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openNote(n.id);
                }
              }}
              className="p-4 sm:px-5 hover:bg-bg-secondary/60 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium border capitalize ${statusBadgeClass(
                      n.status
                    )}`}
                  >
                    {n.status}
                  </span>
                  <code className="text-[11px] font-mono text-accent bg-accent-subtle px-1.5 py-0.5 rounded">
                    {n.id}
                  </code>
                  <span className="text-[11px] text-text-muted">
                    {n.contentLanguage.toUpperCase()}
                    {n.hasTranslation ? " + Translation" : ""}
                  </span>
                </div>

                <p className="text-sm font-medium text-text-primary truncate" dir="auto">
                  {n.heading?.trim() || (
                    <span className="italic text-text-muted">No heading</span>
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted">
                  <span>{lectureTitles[n.lectureId] || n.lectureId}</span>
                  <span>•</span>
                  <span>{n.authorName}</span>
                  <span>•</span>
                  <span>{formatUtc(n.createdAt)}</span>
                </div>
              </div>

              <span className="shrink-0 text-xs font-medium text-accent">
                Edit / Review →
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

