"use client";

interface NoteContentRendererProps {
  /** Sanitized HTML string from TipTap editor */
  content: string;
  isArabic?: boolean;
}

/**
 * Renders Quora-style rich HTML content with proper bidi text support.
 * Images and videos are rendered inline between text paragraphs,
 * not shoved to the bottom like LinkedIn.
 */
export default function NoteContentRenderer({
  content,
  isArabic = false,
}: NoteContentRendererProps) {
  return (
    <div
      className="note-rendered-content"
      dir={isArabic ? "rtl" : "ltr"}
      style={{ textAlign: isArabic ? "right" : "left" }}
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
}
