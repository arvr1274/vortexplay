"use client";

import React, { useState, useRef, useEffect } from "react";
import type { Video, Comment, AdCampaign } from "@/db/schema";
import { AdBanner } from "./AdBanner";
import { VideoCard, formatCompactNumber } from "./VideoCard";
import { MusicWaveVisualizer } from "./MusicWaveVisualizer";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  Subtitles,
  SkipForward,
  RotateCcw,
  RotateCw,
  ThumbsUp,
  ThumbsDown,
  Star,
  Share2,
  Download,
  Bookmark,
  Check,
  Copy,
  Code2,
  MessageSquare,
  Sparkles,
  ArrowLeft,
  Clock,
  CheckCircle2,
  Hash,
  Tag,
  Globe,
  ExternalLink,
  Flame,
  Send,
  Trash2,
  Maximize2,
  X,
  ListMusic,
  FolderPlus,
  Headphones,
  Music,
  Loader2,
} from "lucide-react";

interface VideoPlayerTheatreProps {
  video: Video;
  comments: Comment[];
  recommendations: Video[];
  ads: AdCampaign[];
  currentUser: {
    id: number;
    username: string;
    email: string;
    role: string;
  } | null;
  bookmarkedIds: number[];
  onToggleBookmark: (videoId: number) => void;
  onSelectVideo: (video: Video) => void;
  onBackToGrid: () => void;
  onFilterByTag: (tag: string) => void;
  onFilterByCategory: (category: string) => void;
  onVideoUpdated: (updated: Video) => void;
  onAdClick: (adId: number) => void;
  onDeleteVideo?: (videoId: number) => void;
  isMiniPlayer?: boolean;
  onExpandPlayer?: () => void;
  onClosePlayer?: () => void;
  onOpenQueue?: () => void;
  onAddToPlaylist?: (video: Video) => void;
  onAddToQueue?: (video: Video) => void;
  onPlayNextInQueue?: () => void;
  queueLength?: number;
}

function extractYouTubeEmbedUrl(url: string): string | null {
  const regex =
    /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i;
  const match = url.match(regex);
  if (!match) return null;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const originParam = origin ? `&origin=${encodeURIComponent(origin)}` : "";
  return `https://www.youtube.com/embed/${match[1]}?autoplay=1&rel=0&enablejsapi=1${originParam}`;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function parseTimestampToSeconds(marker: string): number {
  const parts = marker.split(":").map(Number);
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const QUALITY_OPTIONS = [
  { label: "4K 60FPS", bitrate: "48 Mbps UHD", badge: "4K" },
  { label: "1080p HD", bitrate: "16 Mbps FHD", badge: "FHD" },
  { label: "720p HD", bitrate: "7.5 Mbps HD", badge: "HD" },
  { label: "480p Saver", bitrate: "2.5 Mbps SD", badge: "SD" },
];

export function VideoPlayerTheatre({
  video,
  comments: initialComments,
  recommendations,
  ads,
  currentUser,
  bookmarkedIds,
  onToggleBookmark,
  onSelectVideo,
  onBackToGrid,
  onFilterByTag,
  onFilterByCategory,
  onVideoUpdated,
  onAdClick,
  onDeleteVideo,
  isMiniPlayer = false,
  onExpandPlayer,
  onClosePlayer,
  onOpenQueue,
  onAddToPlaylist,
  onAddToQueue,
  onPlayNextInQueue,
  queueLength = 0,
}: VideoPlayerTheatreProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  // Player state
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [currentTime, setCurrentTime] = useState(0);
  const [durationSec, setDurationSec] = useState(() => {
    const parsed = parseTimestampToSeconds(video.duration);
    return parsed > 0 ? parsed : 240;
  });
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [selectedQuality, setSelectedQuality] = useState(
    video.resolution || "4K 60FPS"
  );
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [autoplayNext, setAutoplayNext] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCinemaExpanded, setIsCinemaExpanded] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [qualityToast, setQualityToast] = useState<string | null>(null);

  // Interactive drawers & modals
  const [showShareDrawer, setShowShareDrawer] = useState(false);
  const [showDownloadDrawer, setShowDownloadDrawer] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<string | null>(null);
  const [showSeoInspector, setShowSeoInspector] = useState(false);
  const [includeTimestampInShare, setIncludeTimestampInShare] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Likes, ratings & comments state
  const [userLiked, setUserLiked] = useState(false);
  const [userDisliked, setUserDisliked] = useState(false);
  const [userStarRating, setUserStarRating] = useState<number | null>(null);
  const [hoverStar, setHoverStar] = useState<number | null>(null);
  const [commentsList, setCommentsList] = useState<Comment[]>(initialComments);
  const [commentText, setCommentText] = useState("");
  const [commentUsername, setCommentUsername] = useState(
    currentUser?.username || ""
  );
  const [commentRating, setCommentRating] = useState(5);
  const [stampCurrentTime, setStampCurrentTime] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  const ytEmbedUrl = extractYouTubeEmbedUrl(video.videoUrl);

  // YouTube IFrame API command dispatch
  const sendYouTubeCommand = (func: string, args: (string | number | boolean)[] = []) => {
    if (iframeRef.current?.contentWindow) {
      try {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({
            event: "command",
            func: func,
            args: args,
          }),
          "*"
        );
      } catch (err) {
        console.warn("YouTube postMessage dispatch failed:", err);
      }
    }
  };

  useEffect(() => {
    setCommentsList(initialComments);
  }, [initialComments, video.id]);

  useEffect(() => {
    if (currentUser?.username) {
      setCommentUsername(currentUser.username);
    }
  }, [currentUser]);

  // Reset player states when switching video
  useEffect(() => {
    const parsedDur = parseTimestampToSeconds(video.duration);
    setDurationSec(parsedDur > 0 ? parsedDur : 240);
    setCurrentTime(0);
    setIsPlaying(true);
    setSelectedQuality(video.resolution || "4K 60FPS");
    setUserLiked(false);
    setUserDisliked(false);
    setUserStarRating(null);
    setShowShareDrawer(false);
    setShowDownloadDrawer(false);

    // Increment view counter in DB
    fetch(`/api/videos/${video.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "view" }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.video) onVideoUpdated(d.video);
      })
      .catch(() => {});
  }, [video.id, video.duration]);

  // Listen for YouTube IFrame Player API postMessage responses
  useEffect(() => {
    const handleWindowMessage = (event: MessageEvent) => {
      if (!event.data) return;
      let payload = event.data;
      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch {
          return;
        }
      }

      if (payload && typeof payload === "object") {
        if (payload.event === "onStateChange") {
          // 1: playing, 2: paused, 0: ended
          if (payload.info === 1) {
            setIsPlaying(true);
          } else if (payload.info === 2) {
            setIsPlaying(false);
          } else if (payload.info === 0) {
            setIsPlaying(false);
            if (onPlayNextInQueue && queueLength > 0) {
              onPlayNextInQueue();
            } else if (autoplayNext && recommendations.length > 0) {
              onSelectVideo(recommendations[0]);
            }
          }
        }

        if (payload.event === "infoDelivery" && payload.info) {
          if (typeof payload.info.currentTime === "number" && payload.info.currentTime >= 0) {
            setCurrentTime(payload.info.currentTime);
          }
          if (typeof payload.info.duration === "number" && payload.info.duration > 0) {
            setDurationSec(payload.info.duration);
          }
          if (typeof payload.info.playerState === "number") {
            if (payload.info.playerState === 1) setIsPlaying(true);
            else if (payload.info.playerState === 2 || payload.info.playerState === 0) setIsPlaying(false);
          }
        }
      }
    };

    window.addEventListener("message", handleWindowMessage);
    return () => window.removeEventListener("message", handleWindowMessage);
  }, [autoplayNext, onPlayNextInQueue, queueLength, recommendations, onSelectVideo]);

  // Smooth time ticker for YouTube playback
  useEffect(() => {
    if (!ytEmbedUrl || !isPlaying) return;

    const interval = setInterval(() => {
      sendYouTubeCommand("listening");
      setCurrentTime((prev) => {
        if (durationSec > 0 && prev >= durationSec) {
          return durationSec;
        }
        return prev + 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, ytEmbedUrl, durationSec]);

  // MediaSession API: Keeps audio playing unthrottled when user switches browser tabs & links to OS media controls
  useEffect(() => {
    if (typeof window !== "undefined" && "mediaSession" in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: video.title,
          artist: video.creatorName || "Vortex Music",
          album: video.category || "Music Video",
          artwork: [
            {
              src: video.thumbnailUrl,
              sizes: "512x512",
              type: "image/jpeg",
            },
          ],
        });

        navigator.mediaSession.setActionHandler("play", () => {
          if (ytEmbedUrl) {
            sendYouTubeCommand("playVideo");
            setIsPlaying(true);
          } else if (videoRef.current) {
            videoRef.current.play().catch(() => {});
            setIsPlaying(true);
          }
        });

        navigator.mediaSession.setActionHandler("pause", () => {
          if (ytEmbedUrl) {
            sendYouTubeCommand("pauseVideo");
            setIsPlaying(false);
          } else if (videoRef.current) {
            videoRef.current.pause();
            setIsPlaying(false);
          }
        });

        navigator.mediaSession.setActionHandler("seekto", (details) => {
          if (details.seekTime !== undefined && details.seekTime !== null) {
            setCurrentTime(details.seekTime);
            if (ytEmbedUrl) {
              sendYouTubeCommand("seekTo", [details.seekTime, true]);
            } else if (videoRef.current) {
              videoRef.current.currentTime = details.seekTime;
            }
          }
        });
      } catch (e) {
        console.error("MediaSession setup:", e);
      }
    }
  }, [video.id, video.title, video.creatorName, video.category, video.thumbnailUrl, ytEmbedUrl]);

  const toggleMute = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    if (ytEmbedUrl) {
      sendYouTubeCommand(nextMute ? "mute" : "unMute");
      return;
    }
    if (videoRef.current) {
      videoRef.current.muted = nextMute;
    }
  };

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (ytEmbedUrl) {
      if (isPlaying) {
        sendYouTubeCommand("pauseVideo");
        setIsPlaying(false);
      } else {
        sendYouTubeCommand("playVideo");
        setIsPlaying(true);
      }
      return;
    }

    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const newTime = Number(e.target.value);
    setCurrentTime(newTime);
    if (ytEmbedUrl) {
      sendYouTubeCommand("seekTo", [newTime, true]);
      return;
    }
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
  };

  const skipSeconds = (delta: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const maxDur = durationSec > 0 ? durationSec : 1000;
    const target = Math.max(0, Math.min(maxDur, currentTime + delta));
    setCurrentTime(target);
    if (ytEmbedUrl) {
      sendYouTubeCommand("seekTo", [target, true]);
      return;
    }
    if (videoRef.current) {
      videoRef.current.currentTime = target;
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (ytEmbedUrl) {
      sendYouTubeCommand("setPlaybackRate", [speed]);
    } else if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSpeedMenu(false);
  };

  // Keyboard Shortcuts: Spacebar / K to Play/Pause (prevents default page scroll), Arrows to Seek, M to Mute
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not intercept when typing inside inputs, textareas or editable fields
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.closest("input, textarea, [contenteditable='true']"))
      ) {
        return;
      }

      if (e.code === "Space" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault(); // Prevent browser from scrolling down the page!
        togglePlay();
      } else if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        skipSeconds(-10);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        skipSeconds(10);
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        toggleMute();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPlaying, isMuted, ytEmbedUrl, durationSec, currentTime]);

  const handleQualityChange = (label: string) => {
    const savedTime = currentTime;
    setSelectedQuality(label);
    setShowQualityMenu(false);
    setQualityToast(`Stream locked to ${label}`);
    setTimeout(() => setQualityToast(null), 2500);
    if (videoRef.current) {
      videoRef.current.currentTime = savedTime;
    }
  };

  const handleDownloadAudio = (format: "m4a" | "best" = "m4a") => {
    setDownloadingFormat(format);
    const link = document.createElement("a");
    link.href = `/api/download?videoId=${video.id}&format=${format}`;
    link.setAttribute("download", "");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
      setDownloadingFormat(null);
    }, 4500);
  };

  const handleFullscreen = async () => {
    const container = playerContainerRef.current;
    if (!container) return;
    try {
      if (!document.fullscreenElement) {
        await container.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fallback to Cinema Expanded viewport if sandboxed iframe blocks Fullscreen API
      setIsCinemaExpanded((prev) => !prev);
    }
  };

  // Active subtitle cue
  const activeSubtitle =
    showSubtitles && video.subtitlesData
      ? video.subtitlesData.find(
          (cue) => currentTime >= cue.start && currentTime <= cue.end
        ) || video.subtitlesData[0]
      : null;

  // Interactive actions
  const handleLike = async () => {
    if (userLiked) return;
    setUserLiked(true);
    const res = await fetch(`/api/videos/${video.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "like" }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.video) onVideoUpdated(data.video);
    }
  };

  const handleDislike = async () => {
    if (userDisliked) return;
    setUserDisliked(true);
    const res = await fetch(`/api/videos/${video.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dislike" }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.video) onVideoUpdated(data.video);
    }
  };

  const handleRateStars = async (stars: number) => {
    setUserStarRating(stars);
    const res = await fetch(`/api/videos/${video.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rate", rating: stars }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.video) onVideoUpdated(data.video);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      const res = await fetch(`/api/videos/${video.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: commentUsername.trim() || "CinemaExplorer",
          content: commentText.trim(),
          rating: commentRating,
          timestampMarker: stampCurrentTime ? formatTime(currentTime) : null,
          userId: currentUser?.id,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.comment) {
          setCommentsList((prev) => [data.comment, ...prev]);
          setCommentText("");
          setStampCurrentTime(false);
        }
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/?watch=${video.id}${
          includeTimestampInShare ? `&t=${Math.floor(currentTime)}` : ""
        }`
      : `https://vortexplay.io/watch/${video.slug}`;

  const embedCode = `<iframe src="${shareUrl}" width="1280" height="720" frameborder="0" allowfullscreen title="${video.title}"></iframe>`;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const avgRating =
    video.ratingCount > 0
      ? (video.ratingSum / video.ratingCount).toFixed(1)
      : "4.9";

  const totalVotes = video.likes + video.dislikes;
  const approvalPct =
    totalVotes > 0 ? Math.round((video.likes / totalVotes) * 100) : 98;

  const underPlayerAd = ads.find((a) => a.zone === "under_player");
  const sidebarAd = ads.find((a) => a.zone === "sidebar_box");
  const isBookmarked = bookmarkedIds.includes(video.id);

  const progressPct =
    durationSec > 0
      ? Math.min(100, Math.max(0, (currentTime / durationSec) * 100))
      : 0;

  return (
    <>
      <div className={isMiniPlayer ? "fixed -top-[9999px] -left-[9999px] w-[1px] h-[1px] opacity-0 pointer-events-none overflow-hidden" : "space-y-5 pb-12"}>
      {/* Top Breadcrumb & Back to Discovery Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={onBackToGrid}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141419] hover:bg-[#1E1E26] hover:border-[#FF9000]/50 px-3.5 py-2 text-xs font-bold text-zinc-200 transition cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-[#FF9000]" />
          <span>Back to Discovery Grid</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <button
            onClick={() => onFilterByCategory(video.category)}
            className="rounded-md bg-[#FF9000]/15 border border-[#FF9000]/30 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FF9000] hover:bg-[#FF9000] hover:text-[#0B0B0E] transition cursor-pointer"
          >
            {video.category}
          </button>
          <span className="font-mono text-[11px] text-zinc-500">
            SLUG: /{video.slug}
          </span>
        </div>
      </div>

      {/* Main Split-Screen Theatre Grid (12-column on desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left / Main Theatre Column */}
        <div
          className={`${
            isCinemaExpanded ? "lg:col-span-12" : "lg:col-span-8"
          } space-y-4`}
        >
          {/* Custom Video Player Container */}
          <div
            ref={playerContainerRef}
            className="relative overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl"
          >
            <div className="relative aspect-video w-full bg-[#050507]">
              {ytEmbedUrl ? (
                <iframe
                  ref={iframeRef}
                  id="vortex-yt-player-frame"
                  src={ytEmbedUrl}
                  title={video.title}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  onLoad={() => {
                    sendYouTubeCommand("addEventListener", ["onStateChange"]);
                    sendYouTubeCommand("addEventListener", ["infoDelivery"]);
                    sendYouTubeCommand("listening");
                  }}
                />
              ) : (
                <video
                  ref={videoRef}
                  src={video.videoUrl}
                  poster={video.thumbnailUrl}
                  autoPlay
                  playsInline
                  onClick={togglePlay}
                  onTimeUpdate={(e) =>
                    setCurrentTime(e.currentTarget.currentTime)
                  }
                  onLoadedMetadata={(e) => {
                    setDurationSec(e.currentTarget.duration || 0);
                    e.currentTarget.playbackRate = playbackSpeed;
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => {
                    setIsPlaying(false);
                    if (onPlayNextInQueue && queueLength > 0) {
                      onPlayNextInQueue();
                    } else if (autoplayNext && recommendations.length > 0) {
                      onSelectVideo(recommendations[0]);
                    }
                  }}
                  className="h-full w-full cursor-pointer object-contain"
                />
              )}

              {/* Quality Switch Toast */}
              {qualityToast && (
                <div className="absolute top-4 left-4 z-30 flex items-center gap-2 rounded-lg bg-black/90 border border-[#00F0FF]/50 px-3 py-1.5 font-mono text-xs font-bold text-[#00F0FF] shadow-lg">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{qualityToast}</span>
                </div>
              )}

              {/* Top-Right Live Stream Telemetry Badge */}
              <div className="pointer-events-none absolute top-3 right-3 z-20 flex items-center gap-1.5">
                <span className="rounded bg-black/80 border border-[#FF9000]/50 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#FF9000]">
                  {selectedQuality}
                </span>
                <span className="rounded bg-black/80 border border-white/15 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-300">
                  {playbackSpeed}x SPEED
                </span>
              </div>

              {/* Synchronized Closed Captions / Subtitles Overlay */}
              {!ytEmbedUrl && showSubtitles && activeSubtitle && (
                <div className="pointer-events-none absolute bottom-16 inset-x-4 z-20 flex justify-center">
                  <div className="max-w-xl rounded-lg bg-black/85 border border-white/15 px-3.5 py-1.5 text-center text-xs sm:text-sm font-medium text-zinc-100 shadow-lg">
                    {activeSubtitle.text}
                  </div>
                </div>
              )}
            </div>

            {/* Custom High-Density Player Controls Bar */}
            <div className="border-t border-white/10 bg-[#101015] px-3 py-2.5 sm:px-4">
              {/* Interactive Scrubbing Timeline with Colored Completed Track */}
              <div className="mb-2 flex items-center gap-3">
                <span className="font-mono text-[11px] font-semibold text-[#FF9000] w-11">
                  {formatTime(currentTime)}
                </span>
                <div className="relative flex-1 flex items-center h-4 group cursor-pointer">
                  {/* Full Background Track (Unplayed) */}
                  <div className="absolute left-0 right-0 h-1.5 rounded-full bg-zinc-800 group-hover:h-2 transition-all pointer-events-none" />
                  {/* Completed / Played Part with Gradient Color & Subtle Glow */}
                  <div
                    className="absolute left-0 h-1.5 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF9000] group-hover:h-2 shadow-[0_0_10px_rgba(255,144,0,0.7)] transition-all pointer-events-none"
                    style={{ width: `${progressPct}%` }}
                  />
                  {/* Native Range Slider */}
                  <input
                    type="range"
                    min={0}
                    max={durationSec > 0 ? durationSec : 100}
                    step={0.1}
                    value={currentTime}
                    onChange={handleSeek}
                    aria-label="Seek timeline"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                  />
                  {/* Glowing Slider Thumb */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -ml-2 h-4 w-4 rounded-full bg-[#FF9000] border-2 border-white shadow-[0_0_8px_rgba(255,144,0,0.8)] pointer-events-none z-10 scale-90 group-hover:scale-125 transition-transform"
                    style={{ left: `${progressPct}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] text-zinc-400 w-11 text-right">
                  {durationSec > 0
                    ? formatTime(durationSec)
                    : video.duration}
                </span>
              </div>

              {/* Bottom Control Buttons Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Left Transport Controls */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    onClick={togglePlay}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF9000] text-[#0B0B0E] hover:bg-[#ffa424] transition cursor-pointer"
                    title={isPlaying ? "Pause" : "Play"}
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4 fill-[#0B0B0E]" />
                    ) : (
                      <Play className="h-4 w-4 fill-[#0B0B0E] ml-0.5" />
                    )}
                  </button>

                  <button
                    onClick={(e) => skipSeconds(-10, e)}
                    className="rounded-lg bg-white/5 hover:bg-white/10 px-2 py-1.5 font-mono text-[11px] font-bold text-zinc-300 transition cursor-pointer"
                    title="Rewind 10s"
                  >
                    -10s
                  </button>

                  <button
                    onClick={(e) => skipSeconds(10, e)}
                    className="rounded-lg bg-white/5 hover:bg-white/10 px-2 py-1.5 font-mono text-[11px] font-bold text-zinc-300 transition cursor-pointer"
                    title="Forward 10s"
                  >
                    +10s
                  </button>

                  {/* Mute / Volume */}
                  <div className="flex items-center gap-1.5 ml-1">
                    <button
                      onClick={toggleMute}
                      className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/10 cursor-pointer"
                      title="Mute / Unmute"
                    >
                      {isMuted ? (
                        <VolumeX className="h-4 w-4 text-rose-400" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setVolume(val);
                        setIsMuted(val === 0);
                        if (ytEmbedUrl) {
                          sendYouTubeCommand("setVolume", [val * 100]);
                        } else if (videoRef.current) {
                          videoRef.current.volume = val;
                          videoRef.current.muted = val === 0;
                        }
                      }}
                      aria-label="Volume"
                      className="hidden sm:block h-1 w-16 cursor-pointer accent-[#00F0FF]"
                    />
                  </div>

                  {recommendations.length > 0 && (
                    <button
                      onClick={() => onSelectVideo(recommendations[0])}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 transition cursor-pointer"
                      title="Play Next Recommended Video"
                    >
                      <SkipForward className="h-3.5 w-3.5 text-[#FF9000]" />
                      <span className="hidden md:inline">Next</span>
                    </button>
                  )}

                  <MusicWaveVisualizer
                    isPlaying={isPlaying}
                    variant="mini"
                    className="hidden lg:inline-flex"
                  />
                </div>

                {/* Right Advanced Controls: Speed, Quality, CC, Autoplay, Fullscreen */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Playback Speed Dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => {
                        setShowSpeedMenu((prev) => !prev);
                        setShowQualityMenu(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1A1A22] hover:border-[#FF9000]/50 px-2.5 py-1 font-mono text-[11px] font-bold text-zinc-200 transition cursor-pointer"
                    >
                      <span>{playbackSpeed}x</span>
                    </button>
                    {showSpeedMenu && (
                      <div className="absolute bottom-9 right-0 z-40 w-28 rounded-xl border border-white/15 bg-[#181820] p-1.5 shadow-2xl">
                        <div className="px-2 py-1 font-mono text-[10px] font-bold uppercase text-zinc-400">
                          Speed
                        </div>
                        {SPEED_OPTIONS.map((spd) => (
                          <button
                            key={spd}
                            onClick={() => handleSpeedChange(spd)}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs transition cursor-pointer ${
                              playbackSpeed === spd
                                ? "bg-[#FF9000] font-bold text-[#0B0B0E]"
                                : "text-zinc-200 hover:bg-white/10"
                            }`}
                          >
                            <span>{spd}x</span>
                            {playbackSpeed === spd && (
                              <Check className="h-3 w-3" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quality Selector Dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => {
                        setShowQualityMenu((prev) => !prev);
                        setShowSpeedMenu(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FF9000]/40 bg-[#FF9000]/10 hover:bg-[#FF9000]/20 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FF9000] transition cursor-pointer"
                    >
                      <Settings className="h-3 w-3" />
                      <span>{selectedQuality}</span>
                    </button>
                    {showQualityMenu && (
                      <div className="absolute bottom-9 right-0 z-40 w-48 rounded-xl border border-white/15 bg-[#181820] p-1.5 shadow-2xl">
                        <div className="px-2 py-1 font-mono text-[10px] font-bold uppercase text-zinc-400">
                          Stream Quality
                        </div>
                        {QUALITY_OPTIONS.map((q) => (
                          <button
                            key={q.label}
                            onClick={() => handleQualityChange(q.label)}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                              selectedQuality === q.label
                                ? "bg-[#FF9000] font-bold text-[#0B0B0E]"
                                : "text-zinc-200 hover:bg-white/10"
                            }`}
                          >
                            <div>
                              <div className="font-mono font-bold">
                                {q.label}
                              </div>
                              <div
                                className={`text-[10px] ${
                                  selectedQuality === q.label
                                    ? "text-black/80"
                                    : "text-zinc-400"
                                }`}
                              >
                                {q.bitrate}
                              </div>
                            </div>
                            <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px]">
                              {q.badge}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Subtitles / CC Toggle */}
                  <button
                    onClick={() => setShowSubtitles((prev) => !prev)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
                      showSubtitles
                        ? "border-[#00F0FF]/50 bg-[#00F0FF]/15 text-[#00F0FF]"
                        : "border-white/10 bg-[#1A1A22] text-zinc-400"
                    }`}
                    title="Toggle Closed Captions / Subtitles"
                  >
                    <Subtitles className="h-3.5 w-3.5" />
                    <span>CC</span>
                  </button>

                  {/* Auto-Play Next Toggle */}
                  <button
                    onClick={() => setAutoplayNext((prev) => !prev)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
                      autoplayNext
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                        : "border-white/10 bg-[#1A1A22] text-zinc-400"
                    }`}
                    title="Toggle Auto-Recommendation Playback"
                  >
                    <span>AUTO</span>
                  </button>

                  {/* Fullscreen Toggle */}
                  <button
                    onClick={handleFullscreen}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#1A1A22] hover:bg-[#FF9000] hover:text-[#0B0B0E] px-2.5 py-1 font-mono text-[11px] font-bold text-zinc-200 transition cursor-pointer"
                    title="Full Screen View"
                  >
                    {isFullscreen || isCinemaExpanded ? (
                      <Minimize className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">FULLSCREEN</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Under-Player Companion Ad Banner */}
          <AdBanner
            ad={underPlayerAd}
            variant="under_player"
            onAdClick={onAdClick}
          />

          {/* Video Title, Subtitle & Interactive Action Bar */}
          <div className="rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#FF9000] px-2 py-0.5 font-mono text-[10px] font-black uppercase text-[#0B0B0E]">
                  {video.resolution}
                </span>
                <span className="rounded bg-white/5 border border-white/10 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                  {video.category}
                </span>
                {video.isTrending && (
                  <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-400">
                    <Flame className="h-3 w-3" /> TRENDING STREAM
                  </span>
                )}
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1 max-w-3xl">
                  <h1 className="text-lg sm:text-2xl font-extrabold text-white leading-tight">
                    {video.title}
                  </h1>
                  <h2 className="text-xs sm:text-sm font-medium text-[#00F0FF]">
                    {video.subtitle}
                  </h2>
                </div>

                {/* Real-time Music Waveform Visualizer */}
                <MusicWaveVisualizer
                  isPlaying={isPlaying}
                  barCount={20}
                  showLabel={true}
                  className="shrink-0 self-start md:self-center"
                />
              </div>
            </div>

            {/* Creator Info & Interactive Engagement Toolbar */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pt-3 border-t border-white/10">
              {/* Creator & View Metrics */}
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF9000] to-amber-600 font-extrabold text-[#0B0B0E]">
                  {video.creatorName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                    <span>{video.creatorName}</span>
                    {video.creatorVerified && (
                      <CheckCircle2 className="h-4 w-4 text-[#00F0FF]" />
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs text-zinc-400">
                    <span>{video.views.toLocaleString()} views</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-bold">
                      {approvalPct}% Liked
                    </span>
                    <span>•</span>
                    <span className="text-[#FF9000] font-bold">
                      ★ {avgRating} ({video.ratingCount})
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Like, Dislike, 5-Star Rate, Download, Share, Save */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Like / Dislike Pill */}
                <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#1E1E26] p-0.5">
                  <button
                    onClick={handleLike}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      userLiked
                        ? "bg-emerald-500 text-[#0B0B0E]"
                        : "text-zinc-200 hover:bg-white/5"
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span className="font-mono">
                      {formatCompactNumber(video.likes)}
                    </span>
                  </button>
                  <div className="h-4 w-px bg-white/10" />
                  <button
                    onClick={handleDislike}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      userDisliked
                        ? "bg-rose-500 text-white"
                        : "text-zinc-400 hover:bg-white/5"
                    }`}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Interactive 1-5 Star Rating Widget */}
                <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#1E1E26] px-3 py-1.5">
                  <span className="font-mono text-[10px] font-bold uppercase text-zinc-400 mr-1">
                    Rate:
                  </span>
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active =
                      (hoverStar ?? userStarRating ?? Math.round(Number(avgRating))) >=
                      star;
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverStar(star)}
                        onMouseLeave={() => setHoverStar(null)}
                        onClick={() => handleRateStars(star)}
                        className="p-0.5 transition hover:scale-110 cursor-pointer"
                        title={`Rate ${star} stars`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            active
                              ? "fill-[#FF9000] text-[#FF9000]"
                              : "text-zinc-600"
                          }`}
                        />
                      </button>
                    );
                  })}
                  {userStarRating && (
                    <span className="ml-1 font-mono text-[10px] font-bold text-emerald-400">
                      {userStarRating}★ Saved
                    </span>
                  )}
                </div>

                {/* Download Button */}
                <button
                  onClick={() => {
                    setShowDownloadDrawer((prev) => !prev);
                    setShowShareDrawer(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                    showDownloadDrawer
                      ? "border-[#00F0FF] bg-[#00F0FF] text-[#0B0B0E]"
                      : "border-white/10 bg-[#1E1E26] text-zinc-200 hover:border-[#00F0FF]/50"
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </button>

                {/* Share Button */}
                <button
                  onClick={() => {
                    setShowShareDrawer((prev) => !prev);
                    setShowDownloadDrawer(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                    showShareDrawer
                      ? "border-[#FF9000] bg-[#FF9000] text-[#0B0B0E]"
                      : "border-white/10 bg-[#1E1E26] text-zinc-200 hover:border-[#FF9000]/50"
                  }`}
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>

                {/* Save / Bookmark Button */}
                <button
                  onClick={() => onToggleBookmark(video.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    isBookmarked
                      ? "border-[#FF9000] bg-[#FF9000]/20 text-[#FF9000]"
                      : "border-white/10 bg-[#1E1E26] text-zinc-200 hover:bg-white/5"
                  }`}
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      isBookmarked ? "fill-[#FF9000]" : ""
                    }`}
                  />
                  <span>{isBookmarked ? "Saved" : "Save"}</span>
                </button>

                {/* Add to Playlist Button */}
                {onAddToPlaylist && (
                  <button
                    onClick={() => onAddToPlaylist(video)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1E1E26] hover:border-[#00F0FF]/50 px-3 py-2 text-xs font-bold text-zinc-200 hover:text-white transition cursor-pointer"
                    title="Add song to custom playlist"
                  >
                    <FolderPlus className="h-3.5 w-3.5 text-[#00F0FF]" />
                    <span>Playlist</span>
                  </button>
                )}

                {/* Live Queue Button */}
                {onOpenQueue && (
                  <button
                    onClick={onOpenQueue}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1E1E26] hover:border-[#FF9000]/50 px-3 py-2 text-xs font-bold text-zinc-200 hover:text-white transition cursor-pointer"
                    title="Open Live Session Queue"
                  >
                    <ListMusic className="h-3.5 w-3.5 text-[#FF9000]" />
                    <span>Queue ({queueLength})</span>
                  </button>
                )}

                {/* Admin Delete Video Button */}
                {currentUser?.role === "admin" && onDeleteVideo && (
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          `Permanently delete "${video.title}" from the platform?`
                        )
                      ) {
                        onDeleteVideo(video.id);
                        onBackToGrid();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/30 px-3.5 py-2 text-xs font-bold text-rose-300 transition cursor-pointer"
                    title="Permanently Delete Video (Admin Only)"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                    <span>Delete Video</span>
                  </button>
                )}
              </div>
            </div>

            {/* Expandable High-Fidelity Audio Download Drawer */}
            {showDownloadDrawer && (
              <div className="rounded-xl border border-[#00F0FF]/40 bg-[#0E0E14] p-4 sm:p-5 space-y-4 shadow-2xl animate-in slide-in-from-top-2 duration-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/30 text-[#00F0FF]">
                      <Headphones className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-white">
                        Original Studio Audio Downloader
                      </h4>
                      <p className="text-[11px] text-zinc-400">
                        Extract clean, direct lossless audio stream with full metadata
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold">
                    <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-emerald-400">
                      ✓ Direct Zero-DRM
                    </span>
                    <span className="rounded bg-[#00F0FF]/15 border border-[#00F0FF]/30 px-2 py-0.5 text-[#00F0FF]">
                      320kbps Studio Master
                    </span>
                  </div>
                </div>

                {downloadingFormat && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-[#00F0FF]/50 bg-[#00F0FF]/10 p-3 text-xs text-[#00F0FF] animate-pulse">
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>
                      Extracting & streaming original high-fidelity audio for &ldquo;{video.title}&rdquo;... Please wait!
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Primary Option: Universal Studio Audio (AAC / M4A) */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#141419] p-3.5 hover:border-[#00F0FF] transition group">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-black text-white group-hover:text-[#00F0FF] transition flex items-center gap-1.5">
                          <Music className="h-3.5 w-3.5 text-[#00F0FF]" />
                          Studio AAC (.M4A)
                        </span>
                        <span className="rounded bg-[#FF9000] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#0B0B0E]">
                          RECOMMENDED
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Universal crystal-clear audio. 100% compatible with iPhone, Android, Mac, Windows, car stereos & media players.
                      </p>
                      <div className="font-mono text-[10px] text-zinc-500 pt-1">
                        Bitrate: 256-320 kbps Studio Quality • ~4-7 MB
                      </div>
                    </div>

                    <button
                      onClick={() => handleDownloadAudio("m4a")}
                      disabled={!!downloadingFormat}
                      className="mt-3.5 flex items-center justify-center gap-2 rounded-lg bg-[#00F0FF] hover:bg-[#38f3ff] text-[#0B0B0E] font-bold text-xs py-2 px-3 transition cursor-pointer disabled:opacity-50"
                    >
                      {downloadingFormat === "m4a" ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Preparing Download...</span>
                        </>
                      ) : (
                        <>
                          <Download className="h-3.5 w-3.5" />
                          <span>Download High Quality Audio</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Secondary Option: Maximum Bitrate Studio Master (Opus / WebM) */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#141419] p-3.5 hover:border-[#FF9000] transition group">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-black text-white group-hover:text-[#FF9000] transition flex items-center gap-1.5">
                          <Headphones className="h-3.5 w-3.5 text-[#FF9000]" />
                          Original Studio Master
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-zinc-300">
                          MAX BITRATE
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Pure untouched raw stream extracted directly from official source. Best for audiophile headphones & VLC.
                      </p>
                      <div className="font-mono text-[10px] text-zinc-500 pt-1">
                        Lossless Opus/WebM Stream • Bitrate: 320 kbps Peak
                      </div>
                    </div>

                    <button
                      onClick={() => handleDownloadAudio("best")}
                      disabled={!!downloadingFormat}
                      className="mt-3.5 flex items-center justify-center gap-2 rounded-lg border border-[#FF9000]/60 bg-[#FF9000]/15 hover:bg-[#FF9000] hover:text-[#0B0B0E] text-[#FF9000] font-bold text-xs py-2 px-3 transition cursor-pointer disabled:opacity-50"
                    >
                      {downloadingFormat === "best" ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Extracting Master...</span>
                        </>
                      ) : (
                        <>
                          <Download className="h-3.5 w-3.5" />
                          <span>Download Raw Master Stream</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Expandable Multi-Option Share Drawer */}
            {showShareDrawer && (
              <div className="rounded-xl border border-[#FF9000]/40 bg-[#0B0B0E] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Share2 className="h-4 w-4 text-[#FF9000]" />
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                      Share Video & Embed Code
                    </h4>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeTimestampInShare}
                      onChange={(e) =>
                        setIncludeTimestampInShare(e.target.checked)
                      }
                      className="rounded accent-[#FF9000]"
                    />
                    <span>
                      Start at current time ({formatTime(currentTime)})
                    </span>
                  </label>
                </div>

                {/* Direct Link Copy Row */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 rounded-lg border border-white/15 bg-[#141419] px-3 py-2 font-mono text-xs text-zinc-200 focus:outline-none"
                  />
                  <button
                    onClick={() => copyToClipboard(shareUrl, "link")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF9000] px-3.5 py-2 text-xs font-extrabold text-[#0B0B0E] cursor-pointer"
                  >
                    {copiedKey === "link" ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Multi-Platform Social Share Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `${video.title} - ${shareUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-emerald-600/20 border border-emerald-500/40 hover:bg-emerald-600/30 px-3 py-1.5 text-xs font-bold text-emerald-300 transition"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                      video.title
                    )}&url=${encodeURIComponent(shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-sky-500/20 border border-sky-500/40 hover:bg-sky-500/30 px-3 py-1.5 text-xs font-bold text-sky-300 transition"
                  >
                    X / Twitter
                  </a>
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(
                      shareUrl
                    )}&text=${encodeURIComponent(video.title)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-cyan-500/20 border border-cyan-500/40 hover:bg-cyan-500/30 px-3 py-1.5 text-xs font-bold text-cyan-300 transition"
                  >
                    Telegram
                  </a>
                  <a
                    href={`https://www.reddit.com/submit?url=${encodeURIComponent(
                      shareUrl
                    )}&title=${encodeURIComponent(video.title)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-orange-500/20 border border-orange-500/40 hover:bg-orange-500/30 px-3 py-1.5 text-xs font-bold text-orange-300 transition"
                  >
                    Reddit
                  </a>
                  <button
                    onClick={() => copyToClipboard(embedCode, "embed")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1E1E26] hover:border-[#00F0FF] px-3 py-1.5 text-xs font-bold text-zinc-200 transition cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#00F0FF]" />
                    <span>
                      {copiedKey === "embed"
                        ? "Embed Copied ✓"
                        : "Copy Embed <iframe>"}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Description, Tags, Hashtags & SEO Metadata Box */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0B0B0E]/80 p-3.5 sm:p-4 space-y-3">
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                {video.description}
              </p>

              {/* Clickable Hashtags */}
              {video.hashtags && video.hashtags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Hash className="h-3.5 w-3.5 text-[#00F0FF]" />
                  {video.hashtags.map((h) => (
                    <button
                      key={h}
                      onClick={() => onFilterByTag(h)}
                      className="rounded-md bg-[#00F0FF]/10 hover:bg-[#00F0FF] border border-[#00F0FF]/30 px-2 py-0.5 font-mono text-xs font-semibold text-[#00F0FF] hover:text-[#0B0B0E] transition cursor-pointer"
                    >
                      {h}
                    </button>
                  ))}
                </div>
              )}

              {/* Clickable Topic Tags */}
              {video.tags && video.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-[#FF9000]" />
                  {video.tags.map((t) => (
                    <button
                      key={t}
                      onClick={() => onFilterByTag(t)}
                      className="rounded-md bg-white/5 hover:bg-[#FF9000] border border-white/10 px-2.5 py-0.5 text-xs font-medium text-zinc-300 hover:text-[#0B0B0E] transition cursor-pointer"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}

              {/* Source URL & SEO Metadata Inspector Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                <a
                  href={video.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 hover:text-[#FF9000] truncate max-w-md"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  <span className="truncate">Source Stream: {video.videoUrl}</span>
                </a>

                <button
                  onClick={() => setShowSeoInspector((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141419] hover:border-[#00F0FF]/50 px-2.5 py-1 font-mono text-[11px] font-bold text-[#00F0FF] transition cursor-pointer"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>
                    {showSeoInspector
                      ? "Hide SEO & Schema Inspector"
                      : "Inspect SEO & JSON-LD Schema"}
                  </span>
                </button>
              </div>

              {showSeoInspector && (
                <div className="mt-2 rounded-lg border border-[#00F0FF]/30 bg-[#101016] p-3 font-mono text-[11px] text-zinc-300 space-y-1.5 overflow-x-auto">
                  <div className="text-[#00F0FF] font-bold">
                    // Automated Search Engine Optimization & OpenGraph Tags
                  </div>
                  <div>
                    <span className="text-zinc-500">Meta Title:</span>{" "}
                    <span className="text-white">
                      {video.seoMeta?.metaTitle || video.title}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Meta Description:</span>{" "}
                    <span className="text-zinc-300">
                      {video.seoMeta?.metaDescription || video.description}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Canonical URL:</span>{" "}
                    <span className="text-[#FF9000]">
                      {video.seoMeta?.canonicalUrl || shareUrl}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Keywords:</span>{" "}
                    <span>
                      {(video.seoMeta?.keywords || video.tags).join(", ")}
                    </span>
                  </div>
                  <pre className="mt-2 rounded bg-black/60 p-2 text-[10px] text-emerald-400 overflow-x-auto">
                    {JSON.stringify(
                      {
                        "@context": "https://schema.org",
                        "@type": "VideoObject",
                        name: video.title,
                        description: video.description,
                        thumbnailUrl: [video.thumbnailUrl],
                        contentUrl: video.videoUrl,
                        duration: video.duration,
                        interactionStatistic: {
                          "@type": "InteractionCounter",
                          interactionType: "WatchAction",
                          userInteractionCount: video.views,
                        },
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Comments & Timestamp Discussion Section */}
          <div className="rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#FF9000]" />
                <h3 className="text-base font-extrabold text-white">
                  Viewer Comments & Timestamp Notes ({commentsList.length})
                </h3>
              </div>
              <span className="font-mono text-xs text-zinc-400">
                Click any timestamp to jump player
              </span>
            </div>

            {/* Add Comment Form */}
            <form
              onSubmit={handlePostComment}
              className="rounded-xl border border-white/10 bg-[#0B0B0E] p-3.5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="Your Display Name"
                  value={commentUsername}
                  onChange={(e) => setCommentUsername(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#141419] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-[#FF9000] focus:outline-none"
                />

                <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#141419] px-3 py-2">
                  <span className="text-xs text-zinc-400">Rating:</span>
                  {[1, 2, 3, 4, 5].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCommentRating(st)}
                      className="cursor-pointer"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          commentRating >= st
                            ? "fill-[#FF9000] text-[#FF9000]"
                            : "text-zinc-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#141419] px-3 py-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stampCurrentTime}
                    onChange={(e) => setStampCurrentTime(e.target.checked)}
                    className="accent-[#00F0FF]"
                  />
                  <Clock className="h-3.5 w-3.5 text-[#00F0FF]" />
                  <span>Stamp {formatTime(currentTime)}</span>
                </label>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Share your thoughts on this stream, cinematography, or scene timestamp..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 rounded-lg border border-white/10 bg-[#141419] px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-[#FF9000] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingComment}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FF9000] hover:bg-[#ffa424] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{submittingComment ? "Posting..." : "Post Comment"}</span>
                </button>
              </div>
            </form>

            {/* Comments List */}
            <div className="space-y-2.5">
              {commentsList.map((c) => (
                <div
                  key={c.id}
                  className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-[#0B0B0E]/60 p-3"
                >
                  <div
                    style={{ backgroundColor: c.avatarColor || "#FF9000" }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-black text-[#0B0B0E]"
                  >
                    {c.username.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-white">
                        {c.username}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-[#FF9000]">
                        {"★".repeat(c.rating || 5)}
                      </span>
                      {c.timestampMarker && (
                        <button
                          onClick={() => {
                            const sec = parseTimestampToSeconds(
                              c.timestampMarker!
                            );
                            setCurrentTime(sec);
                            if (videoRef.current) {
                              videoRef.current.currentTime = sec;
                              videoRef.current.play().catch(() => {});
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded bg-[#00F0FF]/15 border border-[#00F0FF]/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#0B0B0E] transition cursor-pointer"
                        >
                          <Clock className="h-2.5 w-2.5" />
                          <span>{c.timestampMarker}</span>
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-xs sm:text-sm text-zinc-300">
                      {c.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Sidebar 300x250 Ad + Auto-Recommendations Queue */}
        <div
          className={`${
            isCinemaExpanded ? "lg:col-span-12" : "lg:col-span-4"
          } space-y-4`}
        >
          {/* Sidebar Box Ad Placement */}
          <AdBanner
            ad={sidebarAd}
            variant="sidebar"
            onAdClick={onAdClick}
          />

          {/* Auto-Recommended Up Next List */}
          <div className="rounded-2xl border border-white/10 bg-[#141419] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#FF9000]" />
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                  Auto-Recommended Up Next
                </h3>
              </div>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                {autoplayNext ? "AUTOPLAY ON" : "MANUAL"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              {recommendations.slice(0, 6).map((rec, idx) => (
                <div key={rec.id} className="relative">
                  {idx === 0 && (
                    <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-bold text-[#FF9000]">
                      <span>UP NEXT #1 MATCH</span>
                      <span>SHARED TAGS / CATEGORY</span>
                    </div>
                  )}
                  <VideoCard
                    video={rec}
                    onSelect={onSelectVideo}
                    onHashtagClick={onFilterByTag}
                    compact
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Full-Width "More Video Recommendations Below" Grid */}
      <div className="pt-4 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-[#FF9000]" />
            <span>More Recommended Streams Based on &ldquo;{video.category}&rdquo;</span>
          </h3>
          <span className="font-mono text-xs text-zinc-400">
            Hover or tap PREVIEW to scrub frames
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {recommendations.slice(0, 8).map((rec) => (
            <VideoCard
              key={rec.id}
              video={rec}
              onSelect={onSelectVideo}
              onHashtagClick={onFilterByTag}
            />
          ))}
        </div>
      </div>
    </div>

    {/* FLOATING PERSISTENT MINI MUSIC PLAYER DOCK (Active across all tabs & views) */}
    {isMiniPlayer && (
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed bottom-16 sm:bottom-5 right-3 sm:right-5 z-50 w-[calc(100vw-24px)] sm:w-[460px] md:w-[490px] rounded-2xl border border-[#FF9000]/60 bg-[#0E0E14]/95 backdrop-blur-xl shadow-2xl p-3 sm:p-3.5 text-white flex flex-col gap-2 transition-all duration-300 animate-in slide-in-from-bottom-5"
      >
        <div className="flex items-center gap-3 min-w-0">
          {/* Thumbnail / Expand trigger */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              onExpandPlayer?.();
            }}
            className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-black border border-white/15 cursor-pointer group shadow-md"
            title="Click thumbnail to expand Full Theatre"
          >
            <img
              src={video.thumbnailUrl}
              alt={video.title}
              className="h-full w-full object-cover group-hover:scale-110 transition duration-300"
            />
            <div className="absolute inset-0 bg-black/40 group-hover:bg-black/10 transition flex items-center justify-center">
              <Maximize2 className="h-4 w-4 text-[#FF9000] drop-shadow" />
            </div>
          </div>

          {/* Song title, artist & wave visualizer */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[9px] uppercase font-bold text-[#FF9000] truncate">
                {video.category}
              </span>
              <span className="text-zinc-600">•</span>
              <span className="font-mono text-[9px] text-[#00F0FF] truncate">
                {video.creatorName}
              </span>
            </div>
            <h4
              onClick={(e) => {
                e.stopPropagation();
                onExpandPlayer?.();
              }}
              className="text-xs font-bold text-white truncate hover:text-[#FF9000] cursor-pointer transition"
              title="Click title to expand Full Theatre"
            >
              {video.title}
            </h4>
            <div className="mt-1 flex items-center gap-2">
              <MusicWaveVisualizer
                isPlaying={isPlaying}
                barCount={12}
                variant="mini"
              />
              <span className="font-mono text-[9px] text-zinc-400">
                {formatTime(currentTime)} / {formatTime(durationSec)}
              </span>
            </div>
          </div>

          {/* Transport & Action Controls */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Rewind -10s */}
            <button
              onClick={(e) => skipSeconds(-10, e)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Rewind 10 seconds"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {/* Play / Pause Button */}
            <button
              onClick={togglePlay}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF9000] text-[#0B0B0E] hover:bg-[#ffa834] transition cursor-pointer shadow-lg shadow-[#FF9000]/30 active:scale-95"
              title={isPlaying ? "Pause Music" : "Play Music"}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-[#0B0B0E]" />
              ) : (
                <Play className="h-4 w-4 fill-[#0B0B0E] ml-0.5" />
              )}
            </button>

            {/* Forward +10s */}
            <button
              onClick={(e) => skipSeconds(10, e)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Forward 10 seconds"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            {/* Next Track Button */}
            {(onPlayNextInQueue || recommendations.length > 0) && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (onPlayNextInQueue && queueLength > 0) {
                    onPlayNextInQueue();
                  } else if (recommendations.length > 0) {
                    onSelectVideo(recommendations[0]);
                  }
                }}
                className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
                title="Play Next Song"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            )}

            {/* Live Queue Drawer Button */}
            {onOpenQueue && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQueue();
                }}
                className="p-1.5 rounded-lg text-zinc-300 hover:text-[#FF9000] hover:bg-white/10 transition cursor-pointer relative"
                title="Open Live Playback Queue"
              >
                <ListMusic className="h-4 w-4" />
                {queueLength > 0 && (
                  <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-[#FF9000] text-[#0B0B0E] font-mono text-[9px] font-black flex items-center justify-center">
                    {queueLength}
                  </span>
                )}
              </button>
            )}

            {/* Expand Full Theatre Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onExpandPlayer?.();
              }}
              className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Expand to Full Theatre"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            {/* Close & Stop Player Button */}
            {onClosePlayer && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onClosePlayer();
                }}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                title="Stop & Close Player"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrubber & Time Bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-2 pt-1 border-t border-white/10 font-mono text-[10px] text-zinc-400"
        >
          <span className="w-9 text-left font-semibold text-[#FF9000]">
            {formatTime(currentTime)}
          </span>
          <div className="relative flex-1 flex items-center h-4 group cursor-pointer">
            {/* Background Track (Unplayed) */}
            <div className="absolute left-0 right-0 h-1.5 rounded-full bg-zinc-800 group-hover:h-2 transition-all pointer-events-none" />
            {/* Completed / Played Part with Vibrant Gradient & Glow */}
            <div
              className="absolute left-0 h-1.5 rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF9000] group-hover:h-2 shadow-[0_0_8px_rgba(255,144,0,0.7)] transition-all pointer-events-none"
              style={{ width: `${progressPct}%` }}
            />
            {/* Native Interactive Range Slider */}
            <input
              type="range"
              min={0}
              max={durationSec > 0 ? durationSec : 100}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
              title="Drag or click to seek track"
            />
            {/* Glowing Slider Thumb */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -ml-1.75 h-3.5 w-3.5 rounded-full bg-[#FF9000] border-2 border-white shadow-[0_0_8px_rgba(255,144,0,0.9)] pointer-events-none z-10 scale-90 group-hover:scale-125 transition-transform"
              style={{ left: `${progressPct}%` }}
            />
          </div>
          <span className="w-9 text-right text-zinc-400">
            {formatTime(durationSec)}
          </span>
          <button
            onClick={toggleMute}
            className="p-1 rounded text-zinc-400 hover:text-white transition cursor-pointer"
            title={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    )}
  </>
  );
}
