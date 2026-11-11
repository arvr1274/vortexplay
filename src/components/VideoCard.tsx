"use client";

import React, { useState, useEffect, useRef } from "react";
import type { Video } from "@/db/schema";
import { MusicWaveVisualizer } from "./MusicWaveVisualizer";
import {
  Play,
  ThumbsUp,
  Star,
  Eye,
  Flame,
  CheckCircle2,
  Film,
  ListPlus,
  FolderPlus,
} from "lucide-react";

interface VideoCardProps {
  video: Video;
  onSelect: (video: Video) => void;
  onHashtagClick?: (hashtag: string) => void;
  compact?: boolean;
  onAddToQueue?: (video: Video) => void;
  onAddToPlaylist?: (video: Video) => void;
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

export function VideoCard({
  video,
  onSelect,
  onHashtagClick,
  compact = false,
  onAddToQueue,
  onAddToPlaylist,
}: VideoCardProps) {
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);
  const [liveVideoPreview, setLiveVideoPreview] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const frames =
    video.previewFrames && video.previewFrames.length > 0
      ? video.previewFrames
      : [video.thumbnailUrl];

  const avgRating =
    video.ratingCount > 0
      ? (video.ratingSum / video.ratingCount).toFixed(1)
      : "4.9";

  const totalVotes = video.likes + video.dislikes;
  const approvalPct =
    totalVotes > 0 ? Math.round((video.likes / totalVotes) * 100) : 98;

  const isDirectMp4 =
    video.videoUrl.endsWith(".mp4") || video.videoUrl.endsWith(".webm");

  useEffect(() => {
    if (isScrubbing && frames.length > 1) {
      intervalRef.current = setInterval(() => {
        setFrameIndex((prev) => (prev + 1) % frames.length);
      }, 650);
    } else {
      setFrameIndex(0);
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isScrubbing, frames.length]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (frames.length <= 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.min(frames.length - 1, Math.floor(relX * frames.length));
    setFrameIndex(idx);
  };

  return (
    <div
      className="group relative flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#141419] transition duration-200 hover:border-[#FF9000]/60 hover:shadow-xl hover:shadow-black/60"
      onMouseEnter={() => setIsScrubbing(true)}
      onMouseLeave={() => {
        setIsScrubbing(false);
        setLiveVideoPreview(false);
      }}
    >
      {/* 16:9 Thumbnail & Interactive Scrubbing Viewport */}
      <div
        onClick={() => onSelect(video)}
        onMouseMove={handleMouseMove}
        className="relative aspect-video w-full cursor-pointer overflow-hidden bg-[#0B0B0E]"
      >
        {liveVideoPreview && isDirectMp4 ? (
          <video
            src={video.videoUrl}
            muted
            autoPlay
            loop
            playsInline
            className="h-full w-full object-cover"
          />
        ) : (
          <img
            src={frames[frameIndex] || video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        )}

        {/* Dark vignette for badge contrast */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/35" />

        {/* Top Scrubbing Progress Segments */}
        {isScrubbing && frames.length > 1 && (
          <div className="absolute top-0 inset-x-0 z-20 flex gap-1 p-1.5 bg-black/50 backdrop-blur-xs">
            {frames.map((_, idx) => (
              <div
                key={idx}
                className={`h-1 flex-1 rounded-full transition-all ${
                  idx === frameIndex ? "bg-[#FF9000]" : "bg-white/25"
                }`}
              />
            ))}
          </div>
        )}

        {/* Top-left Resolution & Trending Badges */}
        <div className="absolute top-2 left-2 z-10 flex flex-wrap items-center gap-1.5 group-hover:opacity-0 transition duration-200">
          <span className="rounded bg-black/85 border border-[#FF9000]/50 px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#FF9000]">
            {video.resolution}
          </span>
          {(isScrubbing || liveVideoPreview) ? (
            <MusicWaveVisualizer isPlaying={true} variant="mini" />
          ) : video.isTrending ? (
            <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/90 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
              <Flame className="h-2.5 w-2.5 fill-white" />
              HOT
            </span>
          ) : null}
        </div>

        {/* Quick Action Overlay on Hover: + Queue & + Playlist */}
        <div className="absolute top-2 left-2 z-20 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition duration-200">
          {onAddToQueue && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddToQueue(video);
              }}
              title="Add to Live Queue"
              className="inline-flex items-center gap-1 rounded bg-black/90 hover:bg-[#FF9000] hover:text-[#0B0B0E] border border-white/20 px-2 py-0.5 font-mono text-[10px] font-bold text-white transition cursor-pointer shadow-md"
            >
              <ListPlus className="h-3 w-3" />
              <span>Queue</span>
            </button>
          )}

          {onAddToPlaylist && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddToPlaylist(video);
              }}
              title="Add to Playlist"
              className="inline-flex items-center gap-1 rounded bg-black/90 hover:bg-[#00F0FF] hover:text-[#0B0B0E] border border-white/20 px-2 py-0.5 font-mono text-[10px] font-bold text-white transition cursor-pointer shadow-md"
            >
              <FolderPlus className="h-3 w-3" />
              <span>Playlist</span>
            </button>
          )}
        </div>

        {/* Mobile / Desktop Preview Toggle Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (isDirectMp4) {
              setLiveVideoPreview((prev) => !prev);
            } else {
              setIsScrubbing((prev) => !prev);
            }
          }}
          title="Toggle Live Preview / Frame Scrub"
          className="absolute top-2 right-2 z-20 inline-flex items-center gap-1 rounded bg-black/80 hover:bg-[#FF9000] border border-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200 hover:text-[#0B0B0E] transition cursor-pointer"
        >
          <Film className="h-3 w-3" />
          <span>{liveVideoPreview ? "LIVE" : isScrubbing ? `F${frameIndex + 1}/${frames.length}` : "PREVIEW"}</span>
        </button>

        {/* Center Play Overlay on Hover */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition duration-200 group-hover:opacity-100">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FF9000] text-[#0B0B0E] shadow-lg shadow-[#FF9000]/40">
            <Play className="h-5 w-5 fill-[#0B0B0E] ml-0.5" />
          </div>
        </div>

        {/* Bottom-left Category & Bottom-right Duration */}
        <div className="absolute bottom-2 left-2 right-2 z-10 flex items-center justify-between gap-2">
          <span className="truncate rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300 border border-white/10">
            {video.category}
          </span>
          <span className="shrink-0 rounded bg-black/90 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white border border-white/15">
            {video.duration}
          </span>
        </div>
      </div>

      {/* Card Metadata Body */}
      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">
        <div>
          <h3
            onClick={() => onSelect(video)}
            className="cursor-pointer text-xs sm:text-sm font-bold leading-snug text-zinc-100 line-clamp-2 group-hover:text-[#FF9000] transition"
          >
            {video.title}
          </h3>

          {!compact && (
            <p className="mt-0.5 text-[11px] text-zinc-400 line-clamp-1">
              {video.subtitle}
            </p>
          )}
        </div>

        <div className="mt-2 pt-2 border-t border-white/[0.06]">
          {/* Creator & Stats Row */}
          <div className="flex items-center justify-between gap-1 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1 truncate font-medium text-zinc-300">
              <span className="truncate">{video.creatorName}</span>
              {video.creatorVerified && (
                <CheckCircle2 className="h-3 w-3 shrink-0 text-[#00F0FF]" />
              )}
            </span>

            <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
              <span className="inline-flex items-center gap-0.5 text-zinc-300">
                <Eye className="h-3 w-3 text-zinc-500" />
                {formatCompactNumber(video.views)}
              </span>
              <span className="inline-flex items-center gap-0.5 text-emerald-400">
                <ThumbsUp className="h-3 w-3" />
                {approvalPct}%
              </span>
              <span className="inline-flex items-center gap-0.5 text-[#FF9000]">
                <Star className="h-3 w-3 fill-[#FF9000]" />
                {avgRating}
              </span>
            </div>
          </div>

          {/* Clickable Hashtags */}
          {!compact && video.hashtags && video.hashtags.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1 overflow-hidden max-h-5">
              {video.hashtags.slice(0, 3).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onHashtagClick) onHashtagClick(tag);
                  }}
                  className="font-mono text-[10px] text-[#00F0FF]/85 hover:text-[#00F0FF] hover:underline cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
