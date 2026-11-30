"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import { VideoEmbed, getVideoEmbedUrl } from "@/lib/tiptap-video-embed";
import { useRef, useCallback } from "react";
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
} from "lucide-react";

// ─── Constants ─────────────────────────────

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/gif", "image/webp"];

// ─── Types ─────────────────────────────────

interface NoteEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  dir?: "ltr" | "rtl";
}

// ─── Toolbar Button ────────────────────────

function ToolbarBtn({
  onClick,
  active = false,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded-md transition-colors ${
        active
          ? "text-accent bg-accent-subtle"
          : "text-text-muted hover:text-text-primary hover:bg-bg-primary"
      }`}
    >
      {children}
    </button>
  );
}

// ─── Helper: read file as base64 data URL ──

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ─── Main Component ────────────────────────

export default function NoteEditor({
  content,
  onChange,
  placeholder = "Write your note here...",
  dir = "ltr",
}: NoteEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Image.configure({
        allowBase64: true,
        inline: false,
      }),
      VideoEmbed,
      Placeholder.configure({
        placeholder,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-accent underline underline-offset-2",
        },
      }),
    ],
    content,
    editorProps: {
      attributes: {
        class: "tiptap",
        dir,
      },
      handlePaste: (view, event) => {
        // 1. Handle image paste from clipboard
        const items = event.clipboardData?.items;
        if (items) {
          for (const item of Array.from(items)) {
            if (ALLOWED_MIME.includes(item.type)) {
              const file = item.getAsFile();
              if (!file) continue;
              if (file.size > MAX_IMAGE_SIZE) {
                alert("Image must be under 5 MB.");
                return true;
              }
              event.preventDefault();
              readFileAsDataUrl(file).then((dataUrl) => {
                view.dispatch(
                  view.state.tr.replaceSelectionWith(
                    view.state.schema.nodes.image.create({ src: dataUrl })
                  )
                );
              });
              return true;
            }
          }
        }

        // 2. Handle YouTube/Vimeo URL paste
        const text = event.clipboardData?.getData("text/plain")?.trim();
        if (text && getVideoEmbedUrl(text)) {
          event.preventDefault();
          editor?.commands.setVideoEmbed({ src: text });
          return true;
        }

        return false;
      },
      handleDrop: (view, event) => {
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;

        const file = files[0];
        if (!ALLOWED_MIME.includes(file.type)) return false;
        if (file.size > MAX_IMAGE_SIZE) {
          alert("Image must be under 5 MB.");
          return true;
        }

        event.preventDefault();
        const coords = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });

        readFileAsDataUrl(file).then((dataUrl) => {
          const node = view.state.schema.nodes.image.create({ src: dataUrl });
          if (coords) {
            view.dispatch(view.state.tr.insert(coords.pos, node));
          } else {
            view.dispatch(view.state.tr.replaceSelectionWith(node));
          }
        });

        return true;
      },
    },
    onUpdate: ({ editor: e }) => {
      onChange(e.getHTML());
    },
  });

  // ─── Toolbar Actions ───────────────────

  const handleImageUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const onFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !editor) return;

      if (!ALLOWED_MIME.includes(file.type)) {
        alert("Only image files (JPEG, PNG, GIF, WebP) are allowed.");
        return;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        alert("Image must be under 5 MB.");
        return;
      }

      readFileAsDataUrl(file).then((dataUrl) => {
        editor.chain().focus().setImage({ src: dataUrl }).run();
      });

      // Reset so the same file can be re-selected
      e.target.value = "";
    },
    [editor]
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

  return (
    <div className="rounded-xl border border-border bg-bg-primary overflow-hidden">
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
      </div>

      {/* Editor */}
      <EditorContent editor={editor} />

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

