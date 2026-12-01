// ═══════════════════════════════════════════
// Shared Note HTML Sanitizer
// ═══════════════════════════════════════════

import sanitizeHtml from "sanitize-html";

export const noteSanitizeConfig: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "h2", "h3", "strong", "em", "a", "ul", "ol", "li",
    "blockquote", "code", "pre", "img", "iframe", "br", "div",
  ],
  allowedAttributes: {
    img: ["src", "alt", "class"],
    iframe: [
      "src", "frameborder", "allowfullscreen", "allow", "width", "height",
    ],
    div: ["data-video-embed", "class"],
    a: ["href", "target", "rel", "class"],
    "*": ["dir"],
  },
  allowedIframeHostnames: [
    "www.youtube.com",
    "youtube.com",
    "player.vimeo.com",
  ],
  allowedSchemesByTag: {
    img: ["https"],
  },
};

export function sanitizeNoteHtml(html: string): string {
  return sanitizeHtml(html, noteSanitizeConfig);
}

/** Check if HTML has meaningful content (text, image, or video). */
export function hasMeaningfulHtml(html: string | null | undefined): boolean {
  if (!html) return false;
  if (/<img\b|<iframe\b/i.test(html)) return true;
  const textOnly = html.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
  return textOnly.length > 0;
}

