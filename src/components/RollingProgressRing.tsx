"use client";

import { useEffect, useState } from "react";

interface RollingProgressRingProps {
  /** Explicit completion percentage (0..100). If omitted, smoothly animates from 8% to 94% while active. */
  percent?: number;
  size?: "sm" | "lg";
  color?: string;
}

export function RollingProgressRing({
  percent,
  size = "sm",
  color = "currentColor",
}: RollingProgressRingProps) {
  const [autoPct, setAutoPct] = useState(8);

  useEffect(() => {
    if (percent !== undefined) return;
    setAutoPct(8);
    const id = setInterval(() => {
      setAutoPct((prev) => {
        if (prev >= 94) return prev;
        const step = prev < 45 ? 7 : prev < 75 ? 4 : 1.5;
        return Math.min(94, prev + step);
      });
    }, 180);
    return () => clearInterval(id);
  }, [percent]);

  const effective = percent !== undefined ? percent : autoPct;
  const clamped = Math.max(0, Math.min(100, Math.round(effective)));

  if (size === "sm") {
    return (
      <span className="inline-flex items-center gap-2">
        <svg
          className="w-4 h-4 animate-spin shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke={color}
            strokeOpacity="0.25"
            strokeWidth="3"
          />
          <path
            d="M21 12a9 9 0 0 0-9-9"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <span className="tabular-nums font-bold">{clamped}%</span>
      </span>
    );
  }

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center w-20 h-20">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 68 68">
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="5"
        />
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-200"
        />
      </svg>
      <svg
        className="absolute inset-0 w-20 h-20 animate-spin"
        viewBox="0 0 68 68"
        fill="none"
      >
        <path
          d="M34 6a28 28 0 0 1 19.8 8.2"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeOpacity="0.35"
        />
      </svg>
      <span className="absolute text-sm font-extrabold text-text-primary tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}
