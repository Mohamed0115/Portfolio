// ═══════════════════════════════════════════
// TipTap Custom Extension — Video Embed
// Supports YouTube & Vimeo inline embeds
// ═══════════════════════════════════════════

import { Node, mergeAttributes } from "@tiptap/core";

/**
 * Parse a YouTube or Vimeo URL and return an embed-ready URL.
 * Returns `null` if the URL is not recognised.
 */
export function getVideoEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);

    // YouTube — various URL shapes
    // https://www.youtube.com/watch?v=ID
    // https://youtu.be/ID
    // https://www.youtube.com/embed/ID
    if (
      u.hostname === "www.youtube.com" ||
      u.hostname === "youtube.com" ||
      u.hostname === "m.youtube.com"
    ) {
      const id = u.searchParams.get("v");
      if (id) return `https://www.youtube.com/embed/${id}`;

      // Already an embed URL
      if (u.pathname.startsWith("/embed/")) return url;
    }

    if (u.hostname === "youtu.be") {
      const id = u.pathname.slice(1);
      if (id) return `https://www.youtube.com/embed/${id}`;
    }

    // Vimeo
    // https://vimeo.com/123456
    // https://player.vimeo.com/video/123456
    if (u.hostname === "vimeo.com" || u.hostname === "www.vimeo.com") {
      const match = u.pathname.match(/^\/(\d+)/);
      if (match) return `https://player.vimeo.com/video/${match[1]}`;
    }

    if (u.hostname === "player.vimeo.com") {
      if (u.pathname.startsWith("/video/")) return url;
    }

    return null;
  } catch {
    return null;
  }
}

export interface VideoEmbedOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    videoEmbed: {
      /**
       * Insert a video embed at the current cursor position.
       * Accepts a raw YouTube/Vimeo URL — it will be converted automatically.
       */
      setVideoEmbed: (options: { src: string }) => ReturnType;
    };
  }
}

export const VideoEmbed = Node.create<VideoEmbedOptions>({
  name: "videoEmbed",

  group: "block",

  atom: true,

  draggable: true,

  addOptions() {
    return {
      HTMLAttributes: {},
    };
  },

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (element) => {
          const iframe = element.querySelector("iframe");
          return iframe?.getAttribute("src") || null;
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-video-embed]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(this.options.HTMLAttributes, {
        "data-video-embed": "",
        class: "note-video-embed",
      }),
      [
        "iframe",
        {
          src: HTMLAttributes.src,
          frameborder: "0",
          allowfullscreen: "true",
          allow:
            "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture",
        },
      ],
    ];
  },

  addCommands() {
    return {
      setVideoEmbed:
        (options) =>
        ({ commands }) => {
          const embedUrl = getVideoEmbedUrl(options.src);
          if (!embedUrl) return false;

          return commands.insertContent({
            type: this.name,
            attrs: { src: embedUrl },
          });
        },
    };
  },
});

