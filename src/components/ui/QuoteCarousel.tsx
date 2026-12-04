"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useReducedMotion } from "framer-motion";
import { Quote } from "lucide-react";
import type { QuoteItem } from "@/data/quotes";

interface QuoteCarouselProps {
  quotes: QuoteItem[];
  ariaLabel?: string;
  baseIntervalMs?: number;
  minIntervalMs?: number;
}

export default function QuoteCarousel({
  quotes,
  ariaLabel = "Inspiring quotes",
  baseIntervalMs = 8000,
  minIntervalMs = 6000,
}: QuoteCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [timerReset, setTimerReset] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(true);

  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const count = quotes.length;

  const goTo = useCallback(
    (index: number) => {
      if (count === 0) return;
      setActiveIndex(((index % count) + count) % count);
      setTimerReset((n) => n + 1);
    },
    [count]
  );

  // Track viewport visibility via IntersectionObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Track browser tab visibility
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(!document.hidden);
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  // Autoplay timer — pauses on hover, keyboard focus-within, hidden tab, or off-screen.
  // Under prefers-reduced-motion, keeps plain crossfade without vertical sliding.
  const isPaused =
    isHovered || isFocused || !isVisible || !isTabVisible || count <= 1;

  useEffect(() => {
    if (isPaused) return;

    const currentLength = quotes[activeIndex]?.text.length ?? 150;
    const duration = Math.max(
      minIntervalMs,
      Math.round(baseIntervalMs + (currentLength - 150) * 20)
    );

    const timer = setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, duration);

    return () => clearTimeout(timer);
  }, [
    activeIndex,
    timerReset,
    isPaused,
    quotes,
    count,
    baseIntervalMs,
    minIntervalMs,
  ]);

  // Keyboard navigation when the carousel or any child has focus
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(activeIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(activeIndex - 1);
    }
  };

  // Touch swipe on mobile
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (t) {
      touchStartRef.current = { x: t.clientX, y: t.clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || count <= 1) return;

    const t = e.changedTouches[0];
    if (!t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        goTo(activeIndex + 1);
      } else {
        goTo(activeIndex - 1);
      }
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    // Pause on keyboard focus-within, without trapping mouse clicks on pagination dots
    if (e.target.matches(":focus-visible")) {
      setIsFocused(true);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsFocused(false);
    }
  };

  if (count === 0) return null;

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-bg-primary rounded-2xl"
    >
      {/* Quote Card */}
      <div className="relative p-8 md:p-12 rounded-2xl bg-bg-card border border-border">
        {/* Gradient accent left border */}
        <div
          className="absolute left-0 top-6 bottom-6 w-1 rounded-full"
          style={{
            background:
              "linear-gradient(to bottom, var(--accent-gradient-from), var(--accent-gradient-to))",
          }}
        />

        <Quote
          size={40}
          className="text-accent/20 mb-4"
          aria-hidden="true"
        />

        {/* Stacked CSS grid cell — height always equals the tallest quote */}
        <div className="grid">
          {quotes.map((item, i) => {
            const isActive = i === activeIndex;
            return (
              <div
                key={item.author}
                aria-hidden={!isActive}
                inert={!isActive}
                style={{
                  opacity: isActive ? 1 : 0,
                  transform:
                    isActive || prefersReducedMotion
                      ? "translateY(0)"
                      : "translateY(10px)",
                  visibility: isActive ? "visible" : "hidden",
                  transition: isActive
                    ? "opacity 500ms ease-in-out, transform 500ms ease-in-out, visibility 0ms linear 0ms"
                    : "opacity 500ms ease-in-out, transform 500ms ease-in-out, visibility 0ms linear 500ms",
                }}
                className={`col-start-1 row-start-1 flex flex-col justify-between ${
                  isActive
                    ? "pointer-events-auto"
                    : "pointer-events-none select-none"
                }`}
              >
                <p className="text-lg md:text-xl text-text-primary leading-relaxed font-medium italic">
                  &ldquo;{item.text}&rdquo;
                </p>
                <div className="mt-6 flex items-center gap-3">
                  <div className="w-10 h-px bg-accent" />
                  <p className="text-sm text-accent font-medium">
                    {item.author}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pagination Dots */}
      {count > 1 && (
        <div className="mt-5 flex items-center justify-center gap-2">
          {quotes.map((item, i) => {
            const isActive = i === activeIndex;
            return (
              <button
                key={item.author}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show quote ${i + 1} of ${count}`}
                aria-current={isActive ? "true" : undefined}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? "w-7 bg-accent"
                    : "w-2 bg-border hover:bg-text-muted"
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
