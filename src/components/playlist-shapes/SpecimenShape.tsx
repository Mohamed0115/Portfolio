"use client";

import { useId } from "react";
import type { ShapeProps } from "./types";

/**
 * SpecimenShape — a tensile-test dogbone specimen.
 * Wide grip ends with serrations, rounded fillet shoulders, narrower gauge
 * section divided into N segments with accent gradient. The last segment
 * ends in a jagged fracture edge. Scales to any N.
 */
export default function SpecimenShape({ videos, onOpen }: ShapeProps) {
  const n = videos.length;
  const rawId = useId();
  const gradId = `sg-${rawId.replace(/:/g, "")}`;

  // ─── SVG coordinates ──────────────────────
  const viewW = 300;
  const viewH = 100;
  const gripW = 28;
  const gripTop = 22;
  const gripBot = 78;
  const gaugeTop = 35;
  const gaugeBot = 65;
  const gaugeH = gaugeBot - gaugeTop;
  const filletW = 24;
  const gaugeStart = gripW + filletW; // 52
  const gaugeEnd = viewW - gripW - filletW; // 248
  const gaugeLen = gaugeEnd - gaugeStart; // 196
  const segW = gaugeLen / n;

  // ─── Dogbone outline path ─────────────────
  const outline = `
    M 0,${gripTop}
    L ${gripW},${gripTop}
    C ${gripW + 12},${gripTop} ${gaugeStart},${gripTop} ${gaugeStart},${gaugeTop}
    L ${gaugeEnd},${gaugeTop}
    C ${gaugeEnd},${gripTop} ${viewW - gripW - 12},${gripTop} ${viewW - gripW},${gripTop}
    L ${viewW},${gripTop}
    L ${viewW},${gripBot}
    L ${viewW - gripW},${gripBot}
    C ${viewW - gripW - 12},${gripBot} ${gaugeEnd},${gripBot} ${gaugeEnd},${gaugeBot}
    L ${gaugeStart},${gaugeBot}
    C ${gaugeStart},${gripBot} ${gripW + 12},${gripBot} ${gripW},${gripBot}
    L 0,${gripBot}
    Z
  `;

  // ─── Fracture edge for last segment ───────
  const fractureJags = [0, 4, -2, 5, -3, 3, -1, 4, -2, 2, 0];
  const buildFracturePath = (segX: number) => {
    const rightX = segX + segW;
    const stepH = gaugeH / (fractureJags.length - 1);
    const jagPoints = fractureJags
      .map((dx, j) => `${rightX + dx},${gaugeTop + j * stepH}`)
      .join(" L ");
    return `M ${segX},${gaugeTop} L ${jagPoints} L ${segX},${gaugeBot} Z`;
  };

  // ─── Key handler for a11y ─────────────────
  const handleKeyDown = (i: number) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      onOpen(i);
    }
  };

  // ─── Font size scaling ────────────────────
  const fontSize = Math.min(11, Math.max(7, segW * 0.4));
  const showLabels = segW >= 14;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="w-full h-full"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Tensile specimen with ${n} segments`}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1={gaugeStart}
          y1="0"
          x2={gaugeEnd}
          y2="0"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" style={{ stopColor: "var(--accent-primary)" }} />
          <stop offset="100%" style={{ stopColor: "var(--accent-light)" }} />
        </linearGradient>
      </defs>

      {/* Dogbone background */}
      <path
        d={outline}
        className="fill-bg-secondary"
        stroke="var(--border-color)"
        strokeWidth={1}
      />

      {/* Grip serrations — left */}
      {[0.25, 0.4, 0.55, 0.7, 0.85].map((frac) => {
        const y = gripTop + frac * (gripBot - gripTop);
        return (
          <line
            key={`ls-${frac}`}
            x1={3}
            y1={y}
            x2={gripW - 3}
            y2={y}
            stroke="var(--border-color)"
            strokeWidth={0.7}
            strokeOpacity={0.6}
          />
        );
      })}

      {/* Grip serrations — right */}
      {[0.25, 0.4, 0.55, 0.7, 0.85].map((frac) => {
        const y = gripTop + frac * (gripBot - gripTop);
        return (
          <line
            key={`rs-${frac}`}
            x1={viewW - gripW + 3}
            y1={y}
            x2={viewW - 3}
            y2={y}
            stroke="var(--border-color)"
            strokeWidth={0.7}
            strokeOpacity={0.6}
          />
        );
      })}

      {/* Gauge segments — interactive parts */}
      {videos.map((video, i) => {
        const segX = gaugeStart + i * segW;
        const isLast = i === n - 1;

        return (
          <g
            key={i}
            role="button"
            tabIndex={0}
            aria-label={`Episode ${i + 1}: ${video.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(i);
            }}
            onKeyDown={handleKeyDown(i)}
            className="specimen-part cursor-pointer"
          >
            <title>
              Ep. {i + 1}: {video.title} ({video.duration})
            </title>
            {isLast ? (
              <path
                d={buildFracturePath(segX)}
                fill={`url(#${gradId})`}
                className="specimen-fill"
              />
            ) : (
              <rect
                x={segX}
                y={gaugeTop}
                width={segW}
                height={gaugeH}
                fill={`url(#${gradId})`}
                className="specimen-fill"
              />
            )}
            {/* Segment divider line */}
            {i > 0 && (
              <line
                x1={segX}
                y1={gaugeTop}
                x2={segX}
                y2={gaugeBot}
                stroke="var(--bg-secondary)"
                strokeWidth={1}
                style={{ pointerEvents: "none" }}
              />
            )}
            {/* Segment number */}
            {showLabels && (
              <text
                x={segX + segW / 2}
                y={(gaugeTop + gaugeBot) / 2 + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={fontSize}
                className="specimen-label select-none"
                style={{ pointerEvents: "none" }}
              >
                {i + 1}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export const maxItems = 8;
