"use client";

import { motion } from "framer-motion";
import { Languages } from "lucide-react";

interface LanguageToggleProps {
  hasArabic: boolean;
  hasEnglish: boolean;
  currentLang: "en" | "ar";
  onToggle: (lang: "en" | "ar") => void;
  /** Compact mode for per-note toggle */
  compact?: boolean;
}

export default function LanguageToggle({
  hasArabic,
  hasEnglish,
  currentLang,
  onToggle,
  compact = false,
}: LanguageToggleProps) {
  // If only one language exists, don't show the toggle
  if (!hasArabic || !hasEnglish) return null;

  return (
    <div className={`flex items-center gap-2 ${compact ? "" : "mb-4"}`}>
      <Languages
        size={compact ? 14 : 16}
        className="text-text-muted shrink-0"
      />
      <div className="relative flex rounded-lg bg-bg-primary border border-border p-0.5">
        {/* Sliding indicator */}
        <motion.div
          layout
          className="absolute top-0.5 bottom-0.5 rounded-md bg-accent"
          style={{ width: "calc(50% - 2px)" }}
          animate={{
            x: currentLang === "en" ? 2 : "calc(100% + 2px)",
          }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
        />

        <button
          onClick={() => onToggle("en")}
          className={`relative z-10 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
            compact ? "px-2 py-0.5 text-[10px]" : ""
          } ${
            currentLang === "en"
              ? "text-white"
              : "text-text-muted hover:text-text-secondary"
          }`}
        >
          English
        </button>
        <button
          onClick={() => onToggle("ar")}
          className={`relative z-10 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
            compact ? "px-2 py-0.5 text-[10px]" : ""
          } ${
            currentLang === "ar"
              ? "text-white"
              : "text-text-muted hover:text-text-secondary"
          }`}
        >
          العربية
        </button>
      </div>
    </div>
  );
}

