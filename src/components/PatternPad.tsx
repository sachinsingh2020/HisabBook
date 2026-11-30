"use client";

import React, { useRef, useState } from "react";

interface PatternPadProps {
  onComplete: (pattern: string) => void;
  disabled?: boolean;
}

const DOTS = [
  { id: 0, x: 40, y: 40 },
  { id: 1, x: 120, y: 40 },
  { id: 2, x: 200, y: 40 },
  { id: 3, x: 40, y: 120 },
  { id: 4, x: 120, y: 120 },
  { id: 5, x: 200, y: 120 },
  { id: 6, x: 40, y: 200 },
  { id: 7, x: 120, y: 200 },
  { id: 8, x: 200, y: 200 },
];

export default function PatternPad({ onComplete, disabled }: PatternPadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [drawing, setDrawing] = useState(false);

  const getNearestDot = (clientX: number, clientY: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 240;
    const y = ((clientY - rect.top) / rect.height) * 240;

    for (const dot of DOTS) {
      const dist = Math.hypot(dot.x - x, dot.y - y);
      if (dist <= 26) return dot.id;
    }
    return null;
  };

  const handleStart = (clientX: number, clientY: number) => {
    if (disabled) return;
    const dot = getNearestDot(clientX, clientY);
    if (dot !== null) {
      setDrawing(true);
      setSelected([dot]);
    }
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (!drawing || disabled) return;
    const dot = getNearestDot(clientX, clientY);
    if (dot !== null && !selected.includes(dot)) {
      setSelected((prev) => [...prev, dot]);
    }
  };

  const handleEnd = () => {
    if (!drawing) return;
    setDrawing(false);
    if (selected.length >= 4) {
      onComplete(selected.join("-"));
    }
    setTimeout(() => setSelected([]), 250);
  };

  return (
    <div className="flex flex-col items-center select-none">
      <svg
        ref={svgRef}
        viewBox="0 0 240 240"
        className="w-56 h-56 touch-none rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer"
        onMouseDown={(e) => handleStart(e.clientX, e.clientY)}
        onMouseMove={(e) => handleMove(e.clientX, e.clientY)}
        onMouseUp={handleEnd}
        onMouseLeave={handleEnd}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) handleStart(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) handleMove(t.clientX, t.clientY);
        }}
        onTouchEnd={handleEnd}
      >
        {selected.length > 1 &&
          selected.slice(0, -1).map((dotId, idx) => {
            const a = DOTS[dotId];
            const b = DOTS[selected[idx + 1]];
            return (
              <line
                key={`${a.id}-${b.id}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#0f766e"
                strokeWidth="5"
                strokeLinecap="round"
              />
            );
          })}

        {DOTS.map((dot) => {
          const active = selected.includes(dot.id);
          return (
            <g key={dot.id}>
              <circle
                cx={dot.x}
                cy={dot.y}
                r={active ? 16 : 12}
                className={
                  active
                    ? "fill-teal-600/20 stroke-teal-600"
                    : "fill-slate-300/60 dark:fill-slate-700 stroke-slate-400"
                }
                strokeWidth="2"
              />
              <circle
                cx={dot.x}
                cy={dot.y}
                r={6}
                className={active ? "fill-teal-600" : "fill-slate-500 dark:fill-slate-400"}
              />
            </g>
          );
        })}
      </svg>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
        Connect at least 4 dots (drag finger or mouse)
      </p>
    </div>
  );
}
