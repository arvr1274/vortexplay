"use client";

import React, { useState, useEffect, useMemo } from "react";
import type { Video, Comment, BlogPost, AdCampaign } from "@/db/schema";
import { VideoCard, formatCompactNumber } from "./VideoCard";
import { VideoPlayerTheatre } from "./VideoPlayerTheatre";
import { AdminStudioPanel } from "./AdminStudioPanel";
import { BlogSection } from "./BlogSection";
import { AdBanner } from "./AdBanner";
import { AuthModal } from "./AuthModal";
import { MusicWaveVisualizer } from "./MusicWaveVisualizer";
import { AddToPlaylistModal, type Playlist } from "./AddToPlaylistModal";
import { LiveQueueDrawer } from "./LiveQueueDrawer";
import { PlaylistView } from "./PlaylistView";
import {
  Search,
  Play,
  Flame,
  Sparkles,
  Film,
  FileText,
  ShieldCheck,
  User,
  LogOut,
  Bookmark,
  Link2,
  X,
  SlidersHorizontal,
  Star,
  Hash,
  Home,
  Grid,
  Radio,
  Music,
  ListMusic,
  ListPlus,
  FolderPlus,
} from "lucide-react";

interface StreamingPortalProps {
  initialVideos: Video[];
  initialBlogs: BlogPost[];
  initialAds: AdCampaign[];
}

const DEFAULT_MUSIC_CATEGORIES = [
  "All",
  "Electronic & EDM",
  "Pop & Hits",
  "Hip-Hop & Rap",
  "Lo-Fi & Chill Beats",
  "Rock & Metal",
  "R&B & Soul",
  "Acoustic & Indie",
  "Bollywood & Indian",
  "Classical & Piano",
  "Jazz & Blues",
  "Synthwave & Cyberbeats",
];

const POPULAR_HASHTAGS = [
  "#musicvideo",
  "#edm",
  "#lofi",
  "#popmusic",
  "#hiphop",
  "#rock",
  "#acoustic",
  "#synthwave",
  "#bassboost",
  "#chillbeats",
];

export function StreamingPortal({
  initialVideos,
  initialBlogs,
  initialAds,
}: StreamingPortalProps) {
  const [videos, setVideos] = useState<Video[]>(initialVideos);
  const [blogs, setBlogs] = useState<BlogPost[]>(initialBlogs);
  const [ads, setAds] = useState<AdCampaign[]>(initialAds);

  // Navigation & Active View: 'discover' | 'watch' | 'blog' | 'admin' | 'saved' | 'playlists'
  const [activeView, setActiveView] = useState<
    "discover" | "watch" | "blog" | "admin" | "saved" | "playlists"
  >("discover");

  // Playlists & Live Session Playback Queue States
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [queueIds, setQueueIds] = useState<number[]>([]);
  const [currentQueueIndex, setCurrentQueueIndex] = useState<number>(0);
  const [isQueueDrawerOpen, setIsQueueDrawerOpen] = useState(false);
  const [isAddToPlaylistModalOpen, setIsAddToPlaylistModalOpen] = useState(false);
  const [playlistModalVideo, setPlaylistModalVideo] = useState<Video | null>(null);

  // Dynamic Music Categories State
  const [categories, setCategories] = useState<string[]>(DEFAULT_MUSIC_CATEGORIES);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedHashtag, setSelectedHashtag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"trending" | "views" | "rating" | "newest">(
    "trending"
  );
  const [qualityFilter, setQualityFilter] = useState<"all" | "4k" | "1080p">(
    "all"
  );

  // Active Watch Video & Comments
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [activeVideoComments, setActiveVideoComments] = useState<Comment[]>([]);
  const [activeRecommendations, setActiveRecommendations] = useState<Video[]>(
    []
  );

  // User Auth & Bookmarks (No login required for regular visitors)
  const [currentUser, setCurrentUser] = useState<{
    id: number;
    email: string;
    username: string;
    role: string;
    avatarUrl?: string;
  } | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<number[]>([]);

  // Initialize Client State: Bookmarks, Playlists, Live Queue, Auth Session, Dynamic Categories
  useEffect(() => {
    // 1. Load bookmarked songs from localStorage
    try {
      const saved = localStorage.getItem("vortex_saved_songs");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setBookmarkedIds(parsed);
      }
    } catch {}

    // 2. Load saved playlists from localStorage (won't vanish on refresh or going back)
    try {
      const savedPlaylists = localStorage.getItem("vortex_playlists");
      if (savedPlaylists) {
        const parsed = JSON.parse(savedPlaylists);
        if (Array.isArray(parsed)) setPlaylists(parsed);
      } else {
        // Initial default starter curated playlists
        const defaultPls: Playlist[] = [
          {
            id: "pl_synthwave_night",
            name: "Synthwave & Cyberpunk Beats",
            description: "High-octane electronic, synth, and cyberpunk 4K music tracks.",
            videoIds: initialVideos.slice(0, 3).map((v) => v.id),
            createdAt: new Date().toISOString(),
          },
          {
            id: "pl_chill_lofi",
            name: "Late Night Lo-Fi & Chill",
            description: "Relaxing acoustic rhythms and ambient studio vibes.",
            videoIds: initialVideos.slice(2, 5).map((v) => v.id),
            createdAt: new Date().toISOString(),
          },
        ];
        setPlaylists(defaultPls);
        localStorage.setItem("vortex_playlists", JSON.stringify(defaultPls));
      }
    } catch {}

    // 3. Load live playback queue and queue index from localStorage
    try {
      const savedQueue = localStorage.getItem("vortex_playback_queue");
      if (savedQueue) {
        const parsed = JSON.parse(savedQueue);
        if (Array.isArray(parsed)) setQueueIds(parsed);
      }
      const savedIndex = localStorage.getItem("vortex_queue_index");
      if (savedIndex) setCurrentQueueIndex(Number(savedIndex) || 0);

      // Restore last active playing track if user refreshed
      const lastVideoId = localStorage.getItem("vortex_last_video_id");
      if (lastVideoId) {
        const found = initialVideos.find((v) => v.id === Number(lastVideoId));
        if (found) {
          setActiveVideo(found);
        }
      }
    } catch {}

    // 4. Restore active session from secure httpOnly cookie
    fetch("/api/auth")
      .then((r) => r.json())
      .then((data) => {
        if (data?.user) setCurrentUser(data.user);
      })
      .catch(() => {});

    // 5. Load dynamic music categories from database
    fetch("/api/categories")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.categories) && data.categories.length > 0) {
          const names: string[] = data.categories.map((c: { name: string }) => c.name);
          setCategories(["All", ...names]);
        }
      })
      .catch(() => {});
  }, [initialVideos]);

  // Open a video in the Watch Theatre and fetch its comments + recommendations
  const handleSelectVideo = async (video: Video) => {
    setActiveVideo(video);
    try {
      localStorage.setItem("vortex_last_video_id", String(video.id));
    } catch {}
    setActiveView("watch");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    try {
      const res = await fetch(`/api/videos/${video.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.video) setActiveVideo(data.video);
        if (data.comments) setActiveVideoComments(data.comments);
        if (data.recommendations)
          setActiveRecommendations(data.recommendations);
      } else {
        setActiveRecommendations(videos.filter((v) => v.id !== video.id));
      }
    } catch {
      setActiveRecommendations(videos.filter((v) => v.id !== video.id));
    }
  };

  // Check URL query parameter `?watch=` on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const watchId = Number(params.get("watch"));
      if (watchId) {
        const found = videos.find((v) => v.id === watchId);
        if (found) handleSelectVideo(found);
      }
    }
  }, []);

  // Filtered & Sorted Videos
  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, "");
    const list = videos.filter((v) => {
      if (activeView === "saved" && !bookmarkedIds.includes(v.id)) {
        return false;
      }
      if (selectedCategory !== "All" && v.category !== selectedCategory) {
        return false;
      }
      if (qualityFilter !== "all") {
        if (!v.resolution.toLowerCase().includes(qualityFilter)) return false;
      }
      if (selectedHashtag) {
        const cleanTag = selectedHashtag.toLowerCase().replace(/^#/, "");
        const hasTag = (v.tags || []).some(
          (t) => t.toLowerCase() === cleanTag
        );
        const hasHash = (v.hashtags || []).some(
          (h) => h.toLowerCase().replace(/^#/, "") === cleanTag
        );
        if (!hasTag && !hasHash) return false;
      }
      if (q) {
        const matchTitle = v.title.toLowerCase().includes(q);
        const matchSub = v.subtitle.toLowerCase().includes(q);
        const matchDesc = v.description.toLowerCase().includes(q);
        const matchCat = v.category.toLowerCase().includes(q);
        const matchCreator = v.creatorName.toLowerCase().includes(q);
        const matchTags = (v.tags || []).some((t) =>
          t.toLowerCase().includes(q)
        );
        const matchHash = (v.hashtags || []).some((h) =>
          h.toLowerCase().includes(q)
        );
        return (
          matchTitle ||
          matchSub ||
          matchDesc ||
          matchCat ||
          matchCreator ||
          matchTags ||
          matchHash
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "views") return b.views - a.views;
      if (sortBy === "rating") {
        const rA = a.ratingCount > 0 ? a.ratingSum / a.ratingCount : 0;
        const rB = b.ratingCount > 0 ? b.ratingSum / b.ratingCount : 0;
        return rB - rA;
      }
      if (sortBy === "newest") {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      if (a.isTrending !== b.isTrending) return a.isTrending ? -1 : 1;
      return b.views - a.views;
    });
  }, [
    videos,
    searchQuery,
    selectedCategory,
    selectedHashtag,
    sortBy,
    qualityFilter,
    activeView,
    bookmarkedIds,
  ]);

  const handleToggleBookmark = (videoId: number) => {
    setBookmarkedIds((prev) => {
      const updated = prev.includes(videoId)
        ? prev.filter((id) => id !== videoId)
        : [...prev, videoId];
      try {
        localStorage.setItem("vortex_saved_songs", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth", { method: "DELETE" });
    } catch {}
    setCurrentUser(null);
    if (activeView === "admin") {
      setActiveView("discover");
    }
  };

  const handleAddCategory = async (name: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.category?.name) {
          setCategories((prev) =>
            prev.includes(data.category.name)
              ? prev
              : [...prev, data.category.name]
          );
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleDeleteCategory = async (name: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/categories?name=${encodeURIComponent(name)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setCategories((prev) => prev.filter((c) => c !== name));
        if (selectedCategory === name) {
          setSelectedCategory("All");
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleUpdateCategory = async (oldName: string, newName: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldName, name: newName }),
      });
      if (res.ok) {
        setCategories((prev) => prev.map((c) => (c === oldName ? newName : c)));
        setVideos((prev) =>
          prev.map((v) => (v.category === oldName ? { ...v, category: newName } : v))
        );
        if (selectedCategory === oldName) {
          setSelectedCategory(newName);
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleVideoUpdated = (updated: Video) => {
    setVideos((prev) =>
      prev.map((v) => (v.id === updated.id ? updated : v))
    );
    if (activeVideo?.id === updated.id) {
      setActiveVideo(updated);
    }
  };

  const handleDeleteVideo = async (videoId: number) => {
    try {
      const res = await fetch(`/api/videos/${videoId}`, { method: "DELETE" });
      if (res.ok) {
        setVideos((prev) => prev.filter((v) => v.id !== videoId));
        if (activeVideo?.id === videoId) {
          setActiveVideo(null);
          setActiveView("discover");
        }
      }
    } catch (err) {
      console.error("Failed to delete video:", err);
    }
  };

  const handleToggleFeaturedVideo = async (videoId: number) => {
    const res = await fetch(`/api/videos/${videoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggleFeatured" }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.video) handleVideoUpdated(data.video);
    }
  };

  const handleDeleteBlog = async (blogId: number) => {
    const res = await fetch(`/api/blogs?id=${blogId}`, { method: "DELETE" });
    if (res.ok) {
      setBlogs((prev) => prev.filter((b) => b.id !== blogId));
    }
  };

  const handleAdClick = async (adId: number) => {
    const res = await fetch("/api/ads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: adId, action: "click" }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.ad) {
        setAds((prev) => prev.map((a) => (a.id === adId ? data.ad : a)));
      }
    }
  };

  const handleToggleAdZone = async (adId: number) => {
    const res = await fetch("/api/ads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: adId, action: "toggle" }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.ad) {
        setAds((prev) => prev.map((a) => (a.id === adId ? data.ad : a)));
      }
    }
  };

  const handleToggleAllAds = async (enable: boolean): Promise<boolean> => {
    try {
      const res = await fetch("/api/ads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle-all", active: enable }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.ads)) {
          setAds(data.ads);
        } else {
          setAds((prev) => prev.map((a) => ({ ...a, isActive: enable })));
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleCreateAd = async (adData: Partial<AdCampaign>): Promise<boolean> => {
    try {
      const res = await fetch("/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(adData),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.ad) {
          setAds((prev) => [data.ad, ...prev]);
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleUpdateAd = async (adId: number, adData: Partial<AdCampaign>): Promise<boolean> => {
    try {
      const res = await fetch("/api/ads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: adId, action: "update", ...adData }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.ad) {
          setAds((prev) => prev.map((a) => (a.id === adId ? data.ad : a)));
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleDeleteAd = async (adId: number): Promise<boolean> => {
    try {
      const res = await fetch(`/api/ads?id=${adId}`, { method: "DELETE" });
      if (res.ok) {
        setAds((prev) => prev.filter((a) => a.id !== adId));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Playlists & Live Session Playback Queue Handlers
  const queueVideos: Video[] = useMemo(() => {
    return queueIds
      .map((id) => videos.find((v) => v.id === id))
      .filter((v): v is Video => Boolean(v));
  }, [queueIds, videos]);

  const handleAddToQueue = (video: Video) => {
    setQueueIds((prev) => {
      const next = [...prev, video.id];
      try {
        localStorage.setItem("vortex_playback_queue", JSON.stringify(next));
      } catch {}
      return next;
    });

    // If no video is currently active, start playing this video immediately
    if (!activeVideo) {
      handleSelectVideo(video);
      setCurrentQueueIndex(0);
      try {
        localStorage.setItem("vortex_queue_index", "0");
      } catch {}
    }
  };

  const handleRemoveFromQueue = (index: number) => {
    setQueueIds((prev) => {
      const next = prev.filter((_, i) => i !== index);
      try {
        localStorage.setItem("vortex_playback_queue", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleClearQueue = () => {
    setQueueIds([]);
    try {
      localStorage.setItem("vortex_playback_queue", JSON.stringify([]));
      localStorage.setItem("vortex_queue_index", "0");
    } catch {}
  };

  const handleMoveQueueItem = (fromIndex: number, toIndex: number) => {
    setQueueIds((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      try {
        localStorage.setItem("vortex_playback_queue", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handlePlayQueueItem = (video: Video, index: number) => {
    setCurrentQueueIndex(index);
    try {
      localStorage.setItem("vortex_queue_index", String(index));
    } catch {}
    handleSelectVideo(video);
  };

  const handlePlayNextInQueue = () => {
    if (queueIds.length === 0) return;
    const nextIdx = (currentQueueIndex + 1) % queueIds.length;
    setCurrentQueueIndex(nextIdx);
    try {
      localStorage.setItem("vortex_queue_index", String(nextIdx));
    } catch {}
    const nextVideo = videos.find((v) => v.id === queueIds[nextIdx]);
    if (nextVideo) {
      handleSelectVideo(nextVideo);
    }
  };

  const handleCreatePlaylist = (name: string, description?: string): Playlist => {
    const newPl: Playlist = {
      id: `pl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name,
      description,
      videoIds: [],
      createdAt: new Date().toISOString(),
    };
    setPlaylists((prev) => {
      const next = [newPl, ...prev];
      try {
        localStorage.setItem("vortex_playlists", JSON.stringify(next));
      } catch {}
      return next;
    });
    return newPl;
  };

  const handleDeletePlaylist = (playlistId: string) => {
    setPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlistId);
      try {
        localStorage.setItem("vortex_playlists", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleToggleSongInPlaylist = (playlistId: string, videoId: number) => {
    setPlaylists((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playlistId) return p;
        const inPl = p.videoIds.includes(videoId);
        return {
          ...p,
          videoIds: inPl
            ? p.videoIds.filter((id) => id !== videoId)
            : [...p.videoIds, videoId],
        };
      });
      try {
        localStorage.setItem("vortex_playlists", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleRemoveSongFromPlaylist = (playlistId: string, videoId: number) => {
    handleToggleSongInPlaylist(playlistId, videoId);
  };

  const handlePlayEntirePlaylist = (playlist: Playlist) => {
    if (playlist.videoIds.length === 0) return;
    setQueueIds(playlist.videoIds);
    setCurrentQueueIndex(0);
    try {
      localStorage.setItem("vortex_playback_queue", JSON.stringify(playlist.videoIds));
      localStorage.setItem("vortex_queue_index", "0");
    } catch {}
    const firstTrack = videos.find((v) => v.id === playlist.videoIds[0]);
    if (firstTrack) {
      handleSelectVideo(firstTrack);
    }
  };

  const handleSaveQueueAsPlaylist = (name: string) => {
    if (queueIds.length === 0) return;
    const pl = handleCreatePlaylist(name, `Created from Live Queue session (${queueIds.length} tracks)`);
    setPlaylists((prev) => {
      const next = prev.map((p) =>
        p.id === pl.id ? { ...p, videoIds: [...queueIds] } : p
      );
      try {
        localStorage.setItem("vortex_playlists", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const leaderboardAd = ads.find((a) => a.zone === "leaderboard_top");
  const inFeedAd = ads.find((a) => a.zone === "in_feed_native");
  const featuredHeroVideo =
    videos.find((v) => v.isFeatured) || videos[0] || null;

  return (
    <div className="min-h-screen bg-[#0B0B0E] text-[#F4F4F6] flex flex-col">
      {/* STICKY TOP STREAMING PORTAL HEADER */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B0B0E]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                setActiveView("discover");
                setSelectedCategory("All");
                setSelectedHashtag(null);
              }}
              className="flex items-center gap-1.5 text-lg sm:text-xl font-black tracking-tight cursor-pointer"
            >
              <span className="text-white">VORTEX</span>
              <span className="rounded-md bg-[#FF9000] px-2 py-0.5 text-[#0B0B0E]">
                PLAY
              </span>
              <span className="hidden xl:inline-block ml-1.5 rounded border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#00F0FF]">
                4K TUBE
              </span>
            </button>

            {/* Desktop Primary Nav Links */}
            <nav className="hidden lg:flex items-center gap-1">
              <button
                onClick={() => setActiveView("discover")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
                  activeView === "discover"
                    ? "bg-white/10 text-[#FF9000]"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>Videos</span>
              </button>

              <button
                onClick={() => setActiveView("blog")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
                  activeView === "blog"
                    ? "bg-white/10 text-[#FF9000]"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Blog & Updates</span>
              </button>

              <button
                onClick={() => setActiveView("saved")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
                  activeView === "saved"
                    ? "bg-white/10 text-[#FF9000]"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>Saved ({bookmarkedIds.length})</span>
              </button>

              <button
                onClick={() => setActiveView("playlists")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
                  activeView === "playlists"
                    ? "bg-white/10 text-[#FF9000]"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <ListMusic className="h-3.5 w-3.5" />
                <span>Playlists ({playlists.length})</span>
              </button>

              <button
                onClick={() => setIsQueueDrawerOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer relative ${
                  isQueueDrawerOpen
                    ? "bg-[#FF9000] text-[#0B0B0E]"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <ListPlus className="h-3.5 w-3.5" />
                <span>Queue ({queueIds.length})</span>
                {queueIds.length > 0 && (
                  <span className="h-2 w-2 rounded-full bg-[#00F0FF] animate-pulse" />
                )}
              </button>
            </nav>
          </div>

          {/* Center Instant Search Bar */}
          <div className="order-3 w-full md:order-2 md:max-w-md lg:max-w-xl flex-1">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400" />
              <input
                type="search"
                placeholder="Search 4K videos, #hashtags, categories, or creators..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeView !== "discover") setActiveView("discover");
                }}
                className="w-full rounded-full border border-white/15 bg-[#141419] pl-10 pr-20 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-[#FF9000] focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-14 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={() => {
                  if (activeView !== "discover") setActiveView("discover");
                }}
                className="absolute right-1.5 rounded-full bg-[#FF9000] hover:bg-[#ffa424] px-3 py-1 text-[11px] font-extrabold uppercase text-[#0B0B0E] transition cursor-pointer"
              >
                Search
              </button>
            </div>
          </div>

          {/* Right Admin Link-Paste Studio Button & Auth Controls */}
          <div className="order-2 md:order-3 flex items-center gap-2">
            {currentUser?.role === "admin" && (
              <button
                onClick={() => setActiveView("admin")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
                  activeView === "admin"
                    ? "bg-[#00F0FF] text-[#0B0B0E] shadow-lg shadow-[#00F0FF]/25"
                    : "border border-[#FF9000]/50 bg-[#FF9000]/15 text-[#FF9000] hover:bg-[#FF9000] hover:text-[#0B0B0E]"
                }`}
                title="Open Admin Studio & Publish Song"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Admin: Paste Song</span>
              </button>
            )}

            {currentUser ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141419] px-2.5 py-1.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#FF9000] font-mono text-[11px] font-black text-[#0B0B0E]">
                  {currentUser.username.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden sm:block text-left">
                  <div className="text-[11px] font-bold text-white leading-none">
                    {currentUser.username}
                  </div>
                  <div className="font-mono text-[9px] uppercase text-[#00F0FF]">
                    {currentUser.role}
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-rose-400 cursor-pointer"
                  title="Log Out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3 py-2 text-xs font-bold text-white transition cursor-pointer"
              >
                <User className="h-3.5 w-3.5 text-[#FF9000]" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* HORIZONTAL SCROLLABLE CATEGORY & HASHTAG PILL BAR */}
        {(activeView === "discover" || activeView === "saved") && (
          <div className="border-t border-white/[0.06] bg-[#101015]/90">
            <div className="mx-auto max-w-[1600px] px-3 sm:px-6 py-2 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1.5 shrink-0">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setSelectedCategory(cat);
                      setSelectedHashtag(null);
                      if (activeView !== "discover") setActiveView("discover");
                    }}
                    className={`rounded-lg px-3 py-1 text-xs font-extrabold transition cursor-pointer shrink-0 ${
                      selectedCategory === cat && !selectedHashtag
                        ? "bg-[#FF9000] text-[#0B0B0E]"
                        : "bg-[#1A1A22] text-zinc-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Right Sort & Quality Controls */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#141419] px-2 py-1">
                  <SlidersHorizontal className="h-3 w-3 text-[#FF9000]" />
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as
                          | "trending"
                          | "views"
                          | "rating"
                          | "newest"
                      )
                    }
                    aria-label="Sort videos"
                    className="bg-transparent font-mono text-[11px] font-bold text-zinc-200 focus:outline-none cursor-pointer"
                  >
                    <option value="trending" className="bg-[#141419]">
                      Sort: Trending 🔥
                    </option>
                    <option value="views" className="bg-[#141419]">
                      Sort: Most Viewed
                    </option>
                    <option value="rating" className="bg-[#141419]">
                      Sort: Top Rated ★
                    </option>
                    <option value="newest" className="bg-[#141419]">
                      Sort: Newest Added
                    </option>
                  </select>
                </div>

                <div className="hidden sm:flex items-center gap-1 rounded-lg border border-white/10 bg-[#141419] p-0.5 font-mono text-[10px]">
                  {(["all", "4k", "1080p"] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => setQualityFilter(q)}
                      className={`rounded px-2 py-0.5 font-bold uppercase transition cursor-pointer ${
                        qualityFilter === q
                          ? "bg-[#00F0FF] text-[#0B0B0E]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* MAIN CONTENT CONTAINER */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 sm:px-6 pt-4 pb-20 md:pb-12">
        {/* VIEW 1: VIDEO DISCOVERY & SAVED GRID */}
        {(activeView === "discover" || activeView === "saved") && (
          <div className="space-y-5">
            {/* Top Leaderboard Ad Placement */}
            <AdBanner
              ad={leaderboardAd}
              variant="leaderboard"
              onAdClick={handleAdClick}
            />

            {/* Featured Hero Spotlight + Instant Link-Publish Quick Bar (shown on default home view) */}
            {activeView === "discover" &&
              !searchQuery &&
              selectedCategory === "All" &&
              !selectedHashtag &&
              featuredHeroVideo && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Hero Spotlight Card (8 cols) */}
                  <div
                    onClick={() => handleSelectVideo(featuredHeroVideo)}
                    className="group relative lg:col-span-8 overflow-hidden rounded-2xl border border-white/15 bg-[#141419] cursor-pointer shadow-2xl min-h-[240px] sm:min-h-[300px] flex flex-col justify-end"
                  >
                    <img
                      src={featuredHeroVideo.thumbnailUrl}
                      alt={featuredHeroVideo.title}
                      className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 opacity-75"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/50 to-transparent" />

                    <div className="relative z-10 p-4 sm:p-6 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded bg-[#FF9000] px-2 py-0.5 font-mono text-[10px] font-black uppercase text-[#0B0B0E]">
                          <Flame className="h-3 w-3 fill-[#0B0B0E]" /> FEATURED
                          PREMIERE
                        </span>
                        <span className="rounded bg-black/80 border border-[#00F0FF]/40 px-2 py-0.5 font-mono text-[10px] font-bold text-[#00F0FF]">
                          {featuredHeroVideo.resolution}
                        </span>
                        <span className="rounded bg-black/80 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                          {featuredHeroVideo.duration}
                        </span>
                      </div>

                      <h1 className="text-lg sm:text-2xl md:text-3xl font-black text-white group-hover:text-[#FF9000] transition leading-tight">
                        {featuredHeroVideo.title}
                      </h1>
                      <p className="text-xs sm:text-sm text-zinc-300 line-clamp-2 max-w-2xl">
                        {featuredHeroVideo.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <span className="inline-flex items-center gap-2 rounded-xl bg-[#FF9000] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] shadow-lg shadow-[#FF9000]/30">
                          <Play className="h-4 w-4 fill-[#0B0B0E]" />
                          <span>Watch Stream Now</span>
                        </span>
                        <span className="font-mono text-xs text-zinc-300">
                          {formatCompactNumber(featuredHeroVideo.views)} views •{" "}
                          {featuredHeroVideo.creatorName}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* High-Fidelity Music Experience Card (4 cols) */}
                  <div className="lg:col-span-4 rounded-2xl border border-[#FF9000]/40 bg-gradient-to-br from-[#141419] via-[#1A1610] to-[#141419] p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xl">
                    <div className="space-y-3">
                      <div className="inline-flex items-center gap-1.5 rounded-md bg-[#00F0FF]/15 border border-[#00F0FF]/40 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#00F0FF]">
                        <Music className="h-3.5 w-3.5" />
                        <span>AUDIOPHILE STREAMING EXPERIENCE</span>
                      </div>
                      <h2 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                        High-Fidelity 4K Music Videos & Studio Audio
                      </h2>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Stream official songs, live acoustic sessions, and high-energy EDM mixes in lossless clarity. Free and open to everyone with zero sign-in required.
                      </p>

                      {/* Music Wave & Feature Badges */}
                      <div className="rounded-xl border border-white/10 bg-[#0B0B0E]/90 p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-mono font-bold">
                          <span className="text-[#FF9000] flex items-center gap-1">
                            <Radio className="h-3.5 w-3.5" />
                            Studio Lossless Audio
                          </span>
                          <span className="text-emerald-400 text-[10px]">
                            320kbps
                          </span>
                        </div>
                        <MusicWaveVisualizer isPlaying={true} barCount={20} />
                        <div className="grid grid-cols-2 gap-1.5 pt-1 font-mono text-[10px] text-zinc-300">
                          <div className="flex items-center gap-1">
                            <span className="text-emerald-400">✓</span> No Login Required
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-[#00F0FF]">✓</span> 4K 60FPS Video
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-[#FF9000]">✓</span> Live Audio Wave
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-purple-400">✓</span> Speed (0.5x - 2x)
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      {currentUser?.role === "admin" ? (
                        <button
                          onClick={() => setActiveView("admin")}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FF9000] hover:bg-[#ffa424] py-2.5 px-4 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer shadow-md shadow-[#FF9000]/20"
                        >
                          <Link2 className="h-4 w-4" />
                          <span>Admin: Publish Song</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedCategory("Electronic & EDM");
                            window.scrollTo({ top: 400, behavior: "smooth" });
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FF9000] hover:bg-[#ffa424] py-2.5 px-4 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer shadow-md shadow-[#FF9000]/20"
                        >
                          <Play className="h-4 w-4 fill-[#0B0B0E]" />
                          <span>Explore Songs</span>
                        </button>
                      )}
                      <button
                        onClick={() => setActiveView("blog")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0B0B0E] hover:border-[#00F0FF] py-2.5 px-3.5 text-xs font-bold text-zinc-200 transition cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#00F0FF]" />
                        <span>Music Blog</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

            {/* Popular Hashtags Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1 no-scrollbar">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase text-zinc-400 mr-1 shrink-0">
                <Hash className="h-3.5 w-3.5 text-[#00F0FF]" />
                Trending Tags:
              </span>
              {selectedHashtag && (
                <button
                  onClick={() => setSelectedHashtag(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 border border-rose-500/40 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-300 shrink-0 cursor-pointer"
                >
                  <span>Clear {selectedHashtag}</span>
                  <X className="h-3 w-3" />
                </button>
              )}
              {POPULAR_HASHTAGS.map((tag) => (
                <button
                  key={tag}
                  onClick={() =>
                    setSelectedHashtag((prev) => (prev === tag ? null : tag))
                  }
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition shrink-0 cursor-pointer ${
                    selectedHashtag === tag
                      ? "border-[#00F0FF] bg-[#00F0FF] font-bold text-[#0B0B0E]"
                      : "border-white/10 bg-[#141419] text-zinc-300 hover:border-[#00F0FF]/50 hover:text-[#00F0FF]"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            {/* Section Heading & Count */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-[#FF9000]" />
                <h2 className="text-base sm:text-xl font-extrabold text-white">
                  {activeView === "saved"
                    ? "Your Saved & Bookmarked Streams"
                    : searchQuery
                      ? `Search Results for "${searchQuery}"`
                      : selectedHashtag
                        ? `Streams Tagged ${selectedHashtag}`
                        : selectedCategory === "All"
                          ? "Trending High-Bitrate Streams"
                          : `${selectedCategory} Streams`}
                </h2>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs font-bold text-[#FF9000]">
                  {filteredVideos.length}
                </span>
              </div>

              <span className="font-mono text-xs text-zinc-400 hidden sm:inline">
                Hover thumbnail or tap PREVIEW to scrub frames • Click to open
                Theatre Player
              </span>
            </div>

            {/* HIGH-DENSITY 2-COLUMN MOBILE / 4-COLUMN DESKTOP VIDEO GRID */}
            {filteredVideos.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#141419] p-10 text-center space-y-3">
                <Film className="mx-auto h-10 w-10 text-zinc-500" />
                <h3 className="text-base font-bold text-white">
                  No matching streams found
                </h3>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Try clearing your search filter or jump into the Admin Studio
                  to paste a new public video link.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("All");
                    setSelectedHashtag(null);
                    setQualityFilter("all");
                    setActiveView("discover");
                  }}
                  className="rounded-xl bg-[#FF9000] px-4 py-2 text-xs font-extrabold uppercase text-[#0B0B0E] cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {filteredVideos.map((video, index) => (
                  <React.Fragment key={video.id}>
                    <VideoCard
                      video={video}
                      onSelect={handleSelectVideo}
                      onHashtagClick={(tag) => {
                        setSelectedHashtag(tag);
                        setActiveView("discover");
                      }}
                      onAddToQueue={handleAddToQueue}
                      onAddToPlaylist={(v) => {
                        setPlaylistModalVideo(v);
                        setIsAddToPlaylistModalOpen(true);
                      }}
                    />
                    {/* Inject Native In-Feed Ad Placement after the 3rd video */}
                    {index === 2 && inFeedAd && inFeedAd.isActive && (
                      <AdBanner
                        ad={inFeedAd}
                        variant="in_feed"
                        onAdClick={handleAdClick}
                      />
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: PLAYLISTS & COLLECTIONS */}
        {activeView === "playlists" && (
          <PlaylistView
            playlists={playlists}
            videos={videos}
            onPlaySong={handleSelectVideo}
            onPlayEntirePlaylist={handlePlayEntirePlaylist}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onRemoveSongFromPlaylist={handleRemoveSongFromPlaylist}
            onAddToQueue={handleAddToQueue}
          />
        )}

        {/* PERSISTENT MUSIC & VIDEO PLAYER (Full Theatre in 'watch' mode, Floating Mini Dock in all other views) */}
        {activeVideo && (
          <VideoPlayerTheatre
            video={activeVideo}
            comments={activeVideoComments}
            recommendations={
              activeRecommendations.length > 0
                ? activeRecommendations
                : videos.filter((v) => v.id !== activeVideo.id)
            }
            ads={ads}
            currentUser={currentUser}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            onSelectVideo={handleSelectVideo}
            onBackToGrid={() => setActiveView("discover")}
            onFilterByTag={(tag) => {
              setSelectedHashtag(tag);
              setActiveView("discover");
            }}
            onFilterByCategory={(cat) => {
              setSelectedCategory(cat);
              setSelectedHashtag(null);
              setActiveView("discover");
            }}
            onVideoUpdated={handleVideoUpdated}
            onAdClick={handleAdClick}
            onDeleteVideo={handleDeleteVideo}
            isMiniPlayer={activeView !== "watch"}
            onExpandPlayer={() => {
              setActiveView("watch");
              if (typeof window !== "undefined") {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            onClosePlayer={() => {
              setActiveVideo(null);
              if (activeView === "watch") setActiveView("discover");
            }}
            onOpenQueue={() => setIsQueueDrawerOpen(true)}
            onAddToPlaylist={(v) => {
              setPlaylistModalVideo(v);
              setIsAddToPlaylistModalOpen(true);
            }}
            onAddToQueue={handleAddToQueue}
            onPlayNextInQueue={handlePlayNextInQueue}
            queueLength={queueIds.length}
          />
        )}

        {/* VIEW 3: BLOG & UPDATES SECTION */}
        {activeView === "blog" && (
          <BlogSection
            blogs={blogs}
            ads={ads}
            onOpenAdminBlogPublisher={() => setActiveView("admin")}
            onAdClick={handleAdClick}
          />
        )}

        {/* VIEW 4: ADMIN STUDIO & LINK-PASTE VIDEO PUBLISHER */}
        {activeView === "admin" && (
          <AdminStudioPanel
            videos={videos}
            blogs={blogs}
            ads={ads}
            allCategories={categories.filter((c) => c !== "All")}
            currentUser={currentUser}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onVideoPublished={(newVideo) => {
              setVideos((prev) => [newVideo, ...prev]);
            }}
            onSelectVideoToPlay={handleSelectVideo}
            onDeleteVideo={handleDeleteVideo}
            onToggleFeaturedVideo={handleToggleFeaturedVideo}
            onBlogPublished={(newBlog) => {
              setBlogs((prev) => [newBlog, ...prev]);
            }}
            onDeleteBlog={handleDeleteBlog}
            onToggleAdZone={handleToggleAdZone}
            onToggleAllAds={handleToggleAllAds}
            onCreateAd={handleCreateAd}
            onUpdateAd={handleUpdateAd}
            onDeleteAd={handleDeleteAd}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
            onUpdateCategory={handleUpdateCategory}
          />
        )}
      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#08080A] py-8 px-4 sm:px-6 mb-14 md:mb-0">
        <div className="mx-auto max-w-[1600px] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-base font-black">
              <span className="text-white">VORTEX</span>
              <span className="rounded bg-[#FF9000] px-1.5 py-0.5 text-[#0B0B0E]">
                PLAY
              </span>
              <span className="font-mono text-xs text-[#00F0FF] ml-2">
                // 4K Music Videos & Studio Audio Streaming
              </span>
            </div>
            <p className="text-xs text-zinc-500 max-w-xl">
              High-definition music video streaming platform featuring dynamic audio waveforms, variable-speed lossless player, genres taxonomy, and zero-upload direct stream link publishing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            {currentUser?.role === "admin" ? (
              <button
                onClick={() => setActiveView("admin")}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-emerald-400 font-bold hover:bg-emerald-500/20 cursor-pointer"
              >
                ● Admin Studio Panel
              </button>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="rounded-lg border border-white/10 bg-[#141419] hover:border-[#00F0FF]/50 px-3.5 py-2 text-zinc-400 hover:text-white transition cursor-pointer"
              >
                Admin Sign-In
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* FIXED MOBILE BOTTOM NAVIGATION BAR (THUMB-ZONE FRIENDLY) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 flex md:hidden items-center justify-around border-t border-white/10 bg-[#0B0B0E]/95 backdrop-blur-md py-2 px-1">
        <button
          onClick={() => setActiveView("discover")}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-bold cursor-pointer ${
            activeView === "discover" ? "text-[#FF9000]" : "text-zinc-400"
          }`}
        >
          <Home className="h-4 w-4" />
          <span>Videos</span>
        </button>

        <button
          onClick={() => {
            if (activeVideo) {
              setActiveView("watch");
            } else if (videos[0]) {
              handleSelectVideo(videos[0]);
            }
          }}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-bold cursor-pointer ${
            activeView === "watch" ? "text-[#FF9000]" : "text-zinc-400"
          }`}
        >
          <Play className="h-4 w-4" />
          <span>Player</span>
        </button>

        <button
          onClick={() => setActiveView("admin")}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-extrabold cursor-pointer ${
            activeView === "admin"
              ? "bg-[#FF9000] text-[#0B0B0E]"
              : "bg-[#FF9000]/15 text-[#FF9000] border border-[#FF9000]/40"
          }`}
        >
          <Link2 className="h-4 w-4" />
          <span>Paste Link</span>
        </button>

        <button
          onClick={() => setActiveView("playlists")}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-bold cursor-pointer ${
            activeView === "playlists" ? "text-[#FF9000]" : "text-zinc-400"
          }`}
        >
          <ListMusic className="h-4 w-4" />
          <span>Playlists</span>
        </button>

        <button
          onClick={() => setActiveView("blog")}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-bold cursor-pointer ${
            activeView === "blog" ? "text-[#FF9000]" : "text-zinc-400"
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Blog</span>
        </button>

        <button
          onClick={() => setAuthModalOpen(true)}
          className="flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-bold text-zinc-400 cursor-pointer"
        >
          <User className="h-4 w-4" />
          <span>Admin</span>
        </button>
      </nav>

      {/* ADD TO PLAYLIST MODAL */}
      <AddToPlaylistModal
        video={playlistModalVideo}
        isOpen={isAddToPlaylistModalOpen}
        onClose={() => {
          setIsAddToPlaylistModalOpen(false);
          setPlaylistModalVideo(null);
        }}
        playlists={playlists}
        onCreatePlaylist={handleCreatePlaylist}
        onToggleSongInPlaylist={handleToggleSongInPlaylist}
      />

      {/* LIVE SESSION QUEUE DRAWER */}
      <LiveQueueDrawer
        isOpen={isQueueDrawerOpen}
        onClose={() => setIsQueueDrawerOpen(false)}
        queue={queueVideos}
        activeVideo={activeVideo}
        isPlaying={true}
        onPlayQueueItem={handlePlayQueueItem}
        onRemoveFromQueue={handleRemoveFromQueue}
        onClearQueue={handleClearQueue}
        onSaveQueueAsPlaylist={handleSaveQueueAsPlaylist}
        onMoveQueueItem={handleMoveQueueItem}
      />

      {/* LOGIN / SIGNUP & ADMIN CREDENTIALS MODAL */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(user) => setCurrentUser(user)}
      />
    </div>
  );
}
