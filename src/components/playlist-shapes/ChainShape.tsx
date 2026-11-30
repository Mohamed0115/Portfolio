"use client";

import type { ShapeProps } from "./types";

/**
 * ChainShape — vertical node-chain (like ROS topic graph).
 * Numbered circles joined by a connecting line, each with episode title + duration.
 * If N > 5 switch to a compact two-column layout to fit the fixed height.
 */
export default function ChainShape({ videos, onOpen }: ShapeProps) {
  const n = videos.length;
  const twoCol = n > 5;

  // ─── Layout constants ─────────────────────
  const viewW = 280;
  const viewH = 160;
  const nodeR = 10;
  const pad = nodeR + 4;

  // ─── Key handler ──────────────────────────
  const handleKeyDown = (i: number) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      onOpen(i);
    }
  };

  // ─── Single column ────────────────────────
  if (!twoCol) {
    const lineX = 22;
    const labelX = lineX + nodeR + 10;
    const spacing = n > 1 ? (viewH - 2 * pad) / (n - 1) : 0;

    return (
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="w-full h-full"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Node chain with ${n} nodes`}
      >
        {/* Connecting line */}
        {n > 1 && (
          <line
            x1={lineX}
            y1={pad}
            x2={lineX}
            y2={pad + spacing * (n - 1)}
            stroke="var(--border-color)"
            strokeWidth={2}
          />
        )}
        {/* Nodes */}
        {videos.map((video, i) => {
          const cy = pad + i * spacing;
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
              className="chain-part cursor-pointer"
            >
              <title>
                Ep. {i + 1}: {video.title} ({video.duration})
              </title>
              <circle
                cx={lineX}
                cy={cy}
                r={nodeR}
                className="chain-circle"
                strokeWidth={1.5}
              />
              {/* Number inside node */}
              <text
                x={lineX}
                y={cy + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={8}
                fontWeight={600}
                className="chain-num select-none"
                style={{ pointerEvents: "none" }}
              >
                {i + 1}
              </text>
              {/* Title + duration */}
              <text
                x={labelX}
                y={cy - 4}
                fontSize={9}
                fontWeight={500}
                className="chain-label select-none"
                style={{ pointerEvents: "none" }}
              >
                {video.title}
              </text>
              <text
                x={labelX}
                y={cy + 8}
                fontSize={8}
                className="chain-duration select-none"
                style={{ pointerEvents: "none" }}
              >
                {video.duration}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // ─── Two-column layout ────────────────────
  const leftN = Math.ceil(n / 2);
  const rightN = n - leftN;
  const leftLineX = 22;
  const rightLineX = 148;
  const leftLabelX = leftLineX + nodeR + 10;
  const rightLabelX = rightLineX + nodeR + 10;
  const leftSpacing = leftN > 1 ? (viewH - 2 * pad) / (leftN - 1) : 0;
  const rightSpacing = rightN > 1 ? (viewH - 2 * pad) / (rightN - 1) : 0;

  const lastLeftY = pad + (leftN - 1) * leftSpacing;
  const firstRightY = pad;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="w-full h-full"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Node chain with ${n} nodes in two columns`}
    >
      {/* Left column line */}
      {leftN > 1 && (
        <line
          x1={leftLineX}
          y1={pad}
          x2={leftLineX}
          y2={lastLeftY}
          stroke="var(--border-color)"
          strokeWidth={2}
        />
      )}
      {/* Cross-over line */}
      <line
        x1={leftLineX}
        y1={lastLeftY}
        x2={rightLineX}
        y2={firstRightY}
        stroke="var(--border-color)"
        strokeWidth={2}
        strokeDasharray="4 3"
      />
      {/* Right column line */}
      {rightN > 1 && (
        <line
          x1={rightLineX}
          y1={pad}
          x2={rightLineX}
          y2={pad + (rightN - 1) * rightSpacing}
          stroke="var(--border-color)"
          strokeWidth={2}
        />
      )}

      {/* Left column nodes */}
      {videos.slice(0, leftN).map((video, i) => {
        const cy = pad + i * leftSpacing;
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
            className="chain-part cursor-pointer"
          >
            <title>
              Ep. {i + 1}: {video.title} ({video.duration})
            </title>
            <circle
              cx={leftLineX}
              cy={cy}
              r={nodeR}
              className="chain-circle"
              strokeWidth={1.5}
            />
            <text
              x={leftLineX}
              y={cy + 1}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={8}
              fontWeight={600}
              className="chain-num select-none"
              style={{ pointerEvents: "none" }}
            >
              {i + 1}
            </text>
            <text
              x={leftLabelX}
              y={cy - 4}
              fontSize={9}
              fontWeight={500}
              className="chain-label select-none"
              style={{ pointerEvents: "none" }}
            >
              {video.title.length > 16
                ? video.title.slice(0, 15) + "…"
                : video.title}
            </text>
            <text
              x={leftLabelX}
              y={cy + 8}
              fontSize={8}
              className="chain-duration select-none"
              style={{ pointerEvents: "none" }}
            >
              {video.duration}
            </text>
          </g>
        );
      })}

      {/* Right column nodes */}
      {videos.slice(leftN).map((video, j) => {
        const globalIdx = leftN + j;
        const cy = pad + j * rightSpacing;
        return (
          <g
            key={globalIdx}
            role="button"
            tabIndex={0}
            aria-label={`Episode ${globalIdx + 1}: ${video.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(globalIdx);
            }}
            onKeyDown={handleKeyDown(globalIdx)}
            className="chain-part cursor-pointer"
          >
            <title>
              Ep. {globalIdx + 1}: {video.title} ({video.duration})
            </title>
            <circle
              cx={rightLineX}
              cy={cy}
              r={nodeR}
              className="chain-circle"
              strokeWidth={1.5}
            />
            <text
              x={rightLineX}
              y={cy + 1}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={8}
              fontWeight={600}
              className="chain-num select-none"
              style={{ pointerEvents: "none" }}
            >
              {globalIdx + 1}
            </text>
            <text
              x={rightLabelX}
              y={cy - 4}
              fontSize={9}
              fontWeight={500}
              className="chain-label select-none"
              style={{ pointerEvents: "none" }}
            >
              {video.title.length > 14
                ? video.title.slice(0, 13) + "…"
                : video.title}
            </text>
            <text
              x={rightLabelX}
              y={cy + 8}
              fontSize={8}
              className="chain-duration select-none"
              style={{ pointerEvents: "none" }}
            >
              {video.duration}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export const maxItems = 10;
