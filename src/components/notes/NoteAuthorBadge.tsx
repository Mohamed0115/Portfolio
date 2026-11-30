"use client";

import { defaultAvatars } from "@/data/notes";
import { Mail } from "lucide-react";

interface NoteAuthorBadgeProps {
  authorName: string;
  authorEmail: string;
  authorLinkedin: string | null;
  authorPhoto: string | null;
  defaultAvatarIndex: number;
  createdAt: string;
}

export default function NoteAuthorBadge({
  authorName,
  authorEmail,
  authorLinkedin,
  authorPhoto,
  defaultAvatarIndex,
  createdAt,
}: NoteAuthorBadgeProps) {
  const avatar = defaultAvatars[defaultAvatarIndex] || defaultAvatars[0];
  const formattedDate = new Date(createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="flex items-center gap-3">
      {/* Avatar */}
      <div className="shrink-0">
        {authorPhoto ? (
          <img
            src={authorPhoto}
            alt={authorName}
            className="w-10 h-10 rounded-full object-cover border-2 border-border"
          />
        ) : (
          <div className="w-10 h-10 rounded-full bg-accent-subtle border-2 border-border flex items-center justify-center text-lg">
            {avatar.emoji}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-text-primary truncate">
            {authorName}
          </span>
          {/* Contact icons */}
          <div className="flex items-center gap-1.5">
            {authorLinkedin && (
              <a
                href={authorLinkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-text-muted hover:text-accent transition-colors"
                title="LinkedIn Profile"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" className="shrink-0">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
              </a>
            )}
            <a
              href={`mailto:${authorEmail}`}
              className="text-text-muted hover:text-accent transition-colors"
              title={authorEmail}
            >
              <Mail size={14} />
            </a>
          </div>
        </div>
        <span className="text-xs text-text-muted">{formattedDate}</span>
      </div>
    </div>
  );
}
