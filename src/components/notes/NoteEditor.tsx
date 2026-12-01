"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { TextSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { VideoEmbed, getVideoEmbedUrl } from "@/lib/tiptap-video-embed";
import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import { upload } from "@vercel/blob/client";
import {
  Bold,
  Italic,
  Heading2,
  Link2,
  List,
  ListOrdered,
  Quote,
  ImagePlus,
  Video,
  Code,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";

// ─── Constants ─────────────────────────────

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/gif", "image/webp"];

// ─── Types ─────────────────────────────────

interface NoteEditorProps {
  content: string;
  onChange: (html: string) => void;
  onUploadStateChange?: (count: number) => void;
  placeholder?: string;
  dir?: "ltr" | "rtl" | "auto";
}

interface PendingUpload {
  id: string;
  previewUrl: string;
  file: File;
  status: "uploading" | "failed";
  error?: string;
}

// ─── ProseMirror Helpers ───────────────────

/**
 * Insert an image node + trailing paragraph and place a TextSelection caret
 * inside the paragraph after the image so typing never overwrites or gets
 * stuck on a NodeSelection over the non-editable <img> atom.
 */
function insertImageWithCaretAfter(view: EditorView, pos: number, src: string) {
  const { schema } = view.state;
  const imageNode = schema.nodes.image.create({ src });
  const paragraphNode = schema.nodes.paragraph.create();
  const safePos = Math.min(Math.max(0, pos), view.state.doc.content.size);
  const tr = view.state.tr.insert(safePos, [imageNode, paragraphNode]);
  const afterImagePos = Math.min(
    safePos + imageNode.nodeSize + 1,
    tr.doc.content.size
  );
  tr.setSelection(TextSelection.near(tr.doc.resolve(afterImagePos)));
  view.dispatch(tr);
  view.focus();
}

/**
 * Swap a local blob: preview URL for the uploaded Vercel Blob URL in place
 * without moving the caret, stealing focus, or polluting undo history.
 */
function replacePreviewSrcInPlace(
  view: EditorView,
  previewUrl: string,
  blobUrl: string
) {
  const { doc, tr } = view.state;
  doc.descendants((node, pos) => {
    if (node.type.name === "image" && node.attrs.src === previewUrl) {
      tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        src: blobUrl,
      });
    }
  });
  if (tr.docChanged) {
    tr.setMeta("addToHistory", false);
    view.dispatch(tr);
  }
}

// ─── Toolbar Button ────────────────────────

function ToolbarBtn({
  onClick,
  active = false,
  title,
  disabled = false,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  title: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`p-1.5 rounded-md transition-colors ${
        disabled
          ? "opacity-40 cursor-not-allowed"
          : active
          ? "text-accent bg-accent-subtle"
          : "text-text-muted hover:text-text-primary hover:bg-bg-primary"
      }`}
    >
      {children}
    </button>
  );
}

// ─── Main Component ────────────────────────

export default function NoteEditor({
  content,
  onChange,
  onUploadStateChange,
  placeholder = "Write your note here...",
  dir = "ltr",
}: NoteEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const [pendingUploads, setPendingUploads] = useState<
    Map<string, PendingUpload>
  >(new Map());
  const pendingUploadsRef = useRef(pendingUploads);

  // Keep ref in sync for use inside callbacks
  useEffect(() => {
    pendingUploadsRef.current = pendingUploads;
  }, [pendingUploads]);

  // Notify parent of active upload count
  const activeCount = Array.from(pendingUploads.values()).filter(
    (u) => u.status === "uploading"
  ).length;

  useEffect(() => {
    onUploadStateChange?.(activeCount);
  }, [activeCount, onUploadStateChange]);

  // ─── Upload a file to Vercel Blob (non-blocking) ────

  const startUpload = useCallback(
    (
      file: File,
      insertIntoEditor: (previewUrl: string, blobUrl: string) => void,
      insertPreview: (previewUrl: string) => void
    ) => {
      // Client-side validation
      if (!ALLOWED_MIME.includes(file.type)) {
        alert("Only image files (JPEG, PNG, GIF, WebP) are allowed.");
        return;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        const sizeMB = (file.size / 1024 / 1024).toFixed(1);
        alert(`This image is ${sizeMB} MB; the limit is 5 MB.`);
        return;
      }

      // Create a local preview immediately
      const previewUrl = URL.createObjectURL(file);
      const uploadId = crypto.randomUUID();

      // Track this upload
      setPendingUploads((prev) => {
        const next = new Map(prev);
        next.set(uploadId, {
          id: uploadId,
          previewUrl,
          file,
          status: "uploading",
        });
        return next;
      });

      // Insert preview into editor right away
      insertPreview(previewUrl);

      // Upload in background
      upload(file.name, file, {
        access: "public",
        handleUploadUrl: "/api/notes/upload",
      })
        .then((blob) => {
          // Swap preview → blob URL in editor
          insertIntoEditor(previewUrl, blob.url);
          // Remove from pending
          setPendingUploads((prev) => {
            const next = new Map(prev);
            next.delete(uploadId);
            return next;
          });
          URL.revokeObjectURL(previewUrl);
        })
        .catch((err) => {
          console.error("[NoteEditor] Upload failed:", err);
          const msg =
            err instanceof Error ? err.message : "Upload failed";
          setPendingUploads((prev) => {
            const next = new Map(prev);
            const entry = next.get(uploadId);
            if (entry) {
              next.set(uploadId, { ...entry, status: "failed", error: msg });
            }
            return next;
          });
        });
    },
    []
  );

  // Memoize extensions and editorProps so upload state changes and typing
  // never trigger TipTap's editor.setOptions() / view.updateState() on re-render.
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        paragraph: { HTMLAttributes: { dir: "auto" } },
        heading: { levels: [2, 3], HTMLAttributes: { dir: "auto" } },
        listItem: { HTMLAttributes: { dir: "auto" } },
        blockquote: { HTMLAttributes: { dir: "auto" } },
        link: {
          openOnClick: false,
          HTMLAttributes: {
            class: "text-accent underline underline-offset-2",
          },
        },
      }),
      Image.configure({
        allowBase64: false,
        inline: false,
      }),
      VideoEmbed,
      Placeholder.configure({
        placeholder,
      }),
    ],
    [placeholder]
  );

  const editorProps = useMemo(
    () => ({
      attributes: {
        class: "tiptap",
        dir,
      },
      handlePaste: (view: EditorView, event: ClipboardEvent) => {
        // 1. Handle image paste from clipboard
        const items = event.clipboardData?.items;
        if (items) {
          for (const item of Array.from(items)) {
            if (ALLOWED_MIME.includes(item.type)) {
              const file = item.getAsFile();
              if (!file) continue;
              event.preventDefault();

              const insertPos = view.state.selection.from;
              startUpload(
                file,
                (previewUrl, blobUrl) => {
                  const currentEditor = editorRef.current;
                  if (currentEditor && !currentEditor.isDestroyed) {
                    replacePreviewSrcInPlace(
                      currentEditor.view,
                      previewUrl,
                      blobUrl
                    );
                  }
                },
                (previewUrl) => {
                  insertImageWithCaretAfter(view, insertPos, previewUrl);
                }
              );
              return true;
            }
          }
        }

        // 2. Handle YouTube/Vimeo URL paste
        const text = event.clipboardData?.getData("text/plain")?.trim();
        if (text && getVideoEmbedUrl(text)) {
          event.preventDefault();
          editorRef.current?.commands.setVideoEmbed({ src: text });
          return true;
        }

        return false;
      },
      handleDrop: (view: EditorView, event: DragEvent) => {
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;

        const file = files[0];
        if (!ALLOWED_MIME.includes(file.type)) return false;

        event.preventDefault();
        const coords = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        const dropPos = coords?.pos ?? view.state.selection.from;

        startUpload(
          file,
          (previewUrl, blobUrl) => {
            const currentEditor = editorRef.current;
            if (currentEditor && !currentEditor.isDestroyed) {
              replacePreviewSrcInPlace(
                currentEditor.view,
                previewUrl,
                blobUrl
              );
            }
          },
          (previewUrl) => {
            insertImageWithCaretAfter(view, dropPos, previewUrl);
          }
        );

        return true;
      },
    }),
    [dir, startUpload]
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content,
    editorProps,
    onUpdate: ({ editor: e }) => {
      onChange(e.getHTML());
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // ─── Retry a failed upload ─────────────

  const retryUpload = useCallback(
    (uploadId: string) => {
      if (!editor) return;
      const entry = pendingUploadsRef.current.get(uploadId);
      if (!entry) return;

      // Set back to uploading
      setPendingUploads((prev) => {
        const next = new Map(prev);
        next.set(uploadId, { ...entry, status: "uploading", error: undefined });
        return next;
      });

      upload(entry.file.name, entry.file, {
        access: "public",
        handleUploadUrl: "/api/notes/upload",
      })
        .then((blob) => {
          // Swap preview → blob URL in editor
          if (editor && !editor.isDestroyed) {
            replacePreviewSrcInPlace(editor.view, entry.previewUrl, blob.url);
          }
          setPendingUploads((prev) => {
            const next = new Map(prev);
            next.delete(uploadId);
            return next;
          });
          URL.revokeObjectURL(entry.previewUrl);
        })
        .catch((err) => {
          const msg =
            err instanceof Error ? err.message : "Upload failed";
          setPendingUploads((prev) => {
            const next = new Map(prev);
            next.set(uploadId, { ...entry, status: "failed", error: msg });
            return next;
          });
        });
    },
    [editor]
  );

  // ─── Remove a failed upload ────────────

  const removeUpload = useCallback(
    (uploadId: string) => {
      if (!editor) return;
      const entry = pendingUploadsRef.current.get(uploadId);
      if (!entry) return;

      // Remove the preview image from the editor
      const { state } = editor.view;
      const { doc, tr } = state;
      let deleted = false;
      doc.descendants((node, pos) => {
        if (
          !deleted &&
          node.type.name === "image" &&
          node.attrs.src === entry.previewUrl
        ) {
          tr.delete(pos, pos + node.nodeSize);
          deleted = true;
        }
      });
      if (deleted) {
        editor.view.dispatch(tr);
      }

      setPendingUploads((prev) => {
        const next = new Map(prev);
        next.delete(uploadId);
        return next;
      });
      URL.revokeObjectURL(entry.previewUrl);
    },
    [editor]
  );

  // ─── Toolbar Actions ───────────────────

  const handleImageUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const onFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !editor) return;

      const insertPos = editor.state.selection.to;
      startUpload(
        file,
        (previewUrl, blobUrl) => {
          if (!editor.isDestroyed) {
            replacePreviewSrcInPlace(editor.view, previewUrl, blobUrl);
          }
        },
        (previewUrl) => {
          insertImageWithCaretAfter(editor.view, insertPos, previewUrl);
        }
      );

      // Reset so the same file can be re-selected
      e.target.value = "";
    },
    [editor, startUpload]
  );

  const handleVideoInsert = useCallback(() => {
    if (!editor) return;
    const url = prompt("Paste a YouTube or Vimeo URL:");
    if (!url) return;
    const embed = getVideoEmbedUrl(url);
    if (!embed) {
      alert("Only YouTube and Vimeo URLs are supported.");
      return;
    }
    editor.commands.setVideoEmbed({ src: url });
  }, [editor]);

  const handleLinkInsert = useCallback(() => {
    if (!editor) return;

    // If a link is already active, remove it
    if (editor.isActive("link")) {
      editor.chain().focus().unsetLink().run();
      return;
    }

    const url = prompt("Enter link URL:");
    if (!url) return;
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: url })
      .run();
  }, [editor]);

  if (!editor) return null;

  const failedUploads = Array.from(pendingUploads.values()).filter(
    (u) => u.status === "failed"
  );

  return (
    <div className="rounded-xl border border-border bg-bg-primary overflow-hidden relative">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 px-3 py-2 border-b border-border bg-bg-secondary/50">
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive("bold")}
          title="Bold"
        >
          <Bold size={16} />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive("italic")}
          title="Italic"
        >
          <Italic size={16} />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={handleLinkInsert}
          active={editor.isActive("link")}
          title="Link"
        >
          <Link2 size={16} />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          active={editor.isActive("heading", { level: 2 })}
          title="Heading"
        >
          <Heading2 size={16} />
        </ToolbarBtn>

        {/* Separator */}
        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive("bulletList")}
          title="Bullet List"
        >
          <List size={16} />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive("orderedList")}
          title="Numbered List"
        >
          <ListOrdered size={16} />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          active={editor.isActive("blockquote")}
          title="Quote"
        >
          <Quote size={16} />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          active={editor.isActive("codeBlock")}
          title="Code Block"
        >
          <Code size={16} />
        </ToolbarBtn>

        {/* Separator */}
        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarBtn onClick={handleImageUpload} title="Insert Image">
          <ImagePlus size={16} />
        </ToolbarBtn>
        <ToolbarBtn onClick={handleVideoInsert} title="Insert Video">
          <Video size={16} />
        </ToolbarBtn>

        {/* Upload status indicator (non-blocking) */}
        {activeCount > 0 && (
          <div className="flex items-center gap-1.5 ml-2 text-xs text-accent">
            <Loader2 size={12} className="animate-spin" />
            <span>
              Uploading {activeCount} image{activeCount > 1 ? "s" : ""}…
            </span>
          </div>
        )}
      </div>

      {/* Editor */}
      <EditorContent editor={editor} />

      {/* Failed upload error banners */}
      {failedUploads.length > 0 && (
        <div className="border-t border-border px-3 py-2 space-y-1.5">
          {failedUploads.map((u) => (
            <div
              key={u.id}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-xs"
            >
              <span className="flex-1 truncate">
                Upload failed: {u.error || "Unknown error"}
              </span>
              <button
                type="button"
                onClick={() => retryUpload(u.id)}
                className="flex items-center gap-1 px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/30 transition-colors text-red-300"
                title="Retry upload"
              >
                <RefreshCw size={12} />
                Retry
              </button>
              <button
                type="button"
                onClick={() => removeUpload(u.id)}
                className="flex items-center gap-1 px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/30 transition-colors text-red-300"
                title="Remove image"
              >
                <Trash2 size={12} />
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Hidden file input for image upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={onFileChange}
        className="hidden"
      />
    </div>
  );
}
