"use client";

import React, { useEffect, useState } from "react";

interface MusicWaveVisualizerProps {
  isPlaying: boolean;
  barCount?: number;
  className?: string;
  variant?: "bars" | "mini" | "banner";
  showLabel?: boolean;
}

export function MusicWaveVisualizer({
  isPlaying,
  barCount = 20,
  className = "",
  variant = "bars",
  showLabel = false,
}: MusicWaveVisualizerProps) {
  // Array of dynamic bar heights (percentage 10 - 100)
  const [heights, setHeights] = useState<number[]>(() =>
    Array.from({ length: barCount }, () => 18)
  );

  useEffect(() => {
    if (!isPlaying) {
      setHeights(Array.from({ length: barCount }, () => 14));
      return;
    }

    const interval = setInterval(() => {
      setHeights(
        Array.from({ length: barCount }, (_, i) => {
          // Natural audio frequency curve: mid-lows higher, varied harmonics
          const baseWeight = Math.sin((i / barCount) * Math.PI) * 45 + 25;
          const jitter = Math.random() * 35;
          return Math.min(100, Math.max(12, Math.round(baseWeight + jitter)));
        })
      );
    }, 120);

    return () => clearInterval(interval);
  }, [isPlaying, barCount]);

  if (variant === "mini") {
    return (
      <div
        className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border border-[#00F0FF]/30 bg-[#00F0FF]/10 font-mono text-[10px] font-bold text-[#00F0FF] ${className}`}
      >
        <span className="flex items-end gap-[2px] h-3 w-4 mr-1">
          <span
            className={`w-[2.5px] rounded-full bg-[#00F0FF] transition-all duration-150 ${
              isPlaying ? "h-3 animate-pulse" : "h-1"
            }`}
          />
          <span
            className={`w-[2.5px] rounded-full bg-[#FF9000] transition-all duration-150 ${
              isPlaying ? "h-2" : "h-1"
            }`}
          />
          <span
            className={`w-[2.5px] rounded-full bg-[#00F0FF] transition-all duration-150 ${
              isPlaying ? "h-3.5" : "h-1"
            }`}
          />
          <span
            className={`w-[2.5px] rounded-full bg-[#FF9000] transition-all duration-150 ${
              isPlaying ? "h-1.5" : "h-1"
            }`}
          />
        </span>
        <span>{isPlaying ? "LIVE AUDIO" : "AUDIO READY"}</span>
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B0B0E]/90 px-3.5 py-2.5 backdrop-blur-md ${className}`}
    >
      <div className="flex items-end gap-[3px] h-7">
        {heights.map((h, i) => {
          // Gradient between #FF9000 and #00F0FF
          const isMid = i % 2 === 0;
          return (
            <div
              key={i}
              style={{ height: `${h}%` }}
              className={`w-[3px] rounded-full transition-all duration-150 ease-out ${
                isMid
                  ? "bg-gradient-to-t from-[#FF9000] to-[#ffa834]"
                  : "bg-gradient-to-t from-[#00F0FF] to-[#66f5ff]"
              } ${isPlaying ? "shadow-xs shadow-[#FF9000]/40" : "opacity-40"}`}
            />
          );
        })}
      </div>

      {showLabel && (
        <div className="flex flex-col justify-center font-mono">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#00F0FF]">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                isPlaying ? "bg-emerald-400 animate-ping" : "bg-zinc-500"
              }`}
            />
            <span>{isPlaying ? "320kbps Audio Stream" : "Audio Paused"}</span>
          </div>
          <div className="text-[11px] font-medium text-zinc-400">
            Real-Time Frequency Visualizer
          </div>
        </div>
      )}
    </div>
  );
}

