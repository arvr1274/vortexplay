"use client";

import React, { useState, useRef } from "react";
import type { Video, BlogPost, AdCampaign } from "@/db/schema";
import {
  Link2,
  Sparkles,
  Play,
  PlusCircle,
  Trash2,
  CheckCircle2,
  Film,
  FileText,
  Megaphone,
  Star,
  ExternalLink,
  ShieldAlert,
  Camera,
  Loader2,
  Eye,
  Search,
  Pencil,
  Power,
  X,
  Check,
  ToggleLeft,
  ToggleRight,
  Sliders,
  DollarSign,
  MousePointerClick,
  Layers,
  Upload,
  RefreshCw,
} from "lucide-react";

/**
 * RFC 4180 compliant CSV parser.
 * Properly parses quoted cells containing commas, escaped quotes (""), and line breaks.
 */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentCell.trim());
        currentCell = "";
      } else if (char === '\r') {
        // ignore carriage return
      } else if (char === '\n') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = "";
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

interface AdminStudioPanelProps {
  videos: Video[];
  blogs: BlogPost[];
  ads: AdCampaign[];
  allCategories: string[];
  currentUser: {
    id: number;
    username: string;
    email: string;
    role: string;
  } | null;
  onOpenAuthModal: () => void;
  onVideoPublished: (newVideo: Video) => void;
  onSelectVideoToPlay: (video: Video) => void;
  onDeleteVideo: (videoId: number) => void;
  onToggleFeaturedVideo: (videoId: number) => void;
  onBlogPublished: (newBlog: BlogPost) => void;
  onDeleteBlog: (blogId: number) => void;
  onToggleAdZone: (adId: number) => void;
  onToggleAllAds: (enable: boolean) => Promise<boolean>;
  onCreateAd: (adData: Partial<AdCampaign>) => Promise<boolean>;
  onUpdateAd: (adId: number, adData: Partial<AdCampaign>) => Promise<boolean>;
  onDeleteAd: (adId: number) => Promise<boolean>;
  onAddCategory: (categoryName: string) => Promise<boolean>;
  onDeleteCategory: (categoryName: string) => Promise<boolean>;
  onUpdateCategory: (oldName: string, newName: string) => Promise<boolean>;
}

const SAMPLE_PUBLIC_VIDEO_LINKS = [
  {
    label: "Synthwave Modular Session (4K 60FPS)",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
  },
  {
    label: "Tokyo EDM & Future Bass (4K Master)",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
  },
  {
    label: "Alpine Acoustic Guitar & Ambient (4K)",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  },
  {
    label: "Touge Midnight Drift Phonk (4K Audio)",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
  },
  {
    label: "Sintel Philharmonic Symphony (4K HDR)",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
  },
];

const DEFAULT_MUSIC_CATEGORIES = [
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

const BLOG_CATEGORIES = [
  "Music Releases",
  "Artist Spotlight",
  "Audio Codecs",
  "Category Guides",
];

function formatDurationSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "03:45";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AdminStudioPanel({
  videos,
  blogs,
  ads,
  allCategories = DEFAULT_MUSIC_CATEGORIES,
  currentUser,
  onOpenAuthModal,
  onVideoPublished,
  onSelectVideoToPlay,
  onDeleteVideo,
  onToggleFeaturedVideo,
  onBlogPublished,
  onDeleteBlog,
  onToggleAdZone,
  onToggleAllAds,
  onCreateAd,
  onUpdateAd,
  onDeleteAd,
  onAddCategory,
  onDeleteCategory,
  onUpdateCategory,
}: AdminStudioPanelProps) {
  const [activeTab, setActiveTab] = useState<
    "link_publisher" | "batch_uploader" | "video_catalog" | "category_manager" | "blog_publisher" | "ad_manager"
  >("link_publisher");

  // Batch Uploader States
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [batchCategory, setBatchCategory] = useState("Bollywood & Indian");
  const [batchUploading, setBatchUploading] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [batchResults, setBatchResults] = useState<{ total: number; successCount: number; failedCount: number } | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchPreviewItems, setBatchPreviewItems] = useState<any[]>([]);

  const handleProcessBatchFile = async (file: File) => {
    if (!file) return;
    setBatchFile(file);
    setBatchError(null);
    setBatchResults(null);

    try {
      const text = await file.text();
      let parsedItems: any[] = [];
      const cleanCell = (val?: string) => (val || "").replace(/^"+|"+$/g, "").trim();

      if (file.name.toLowerCase().endsWith(".json")) {
        const json = JSON.parse(text);
        parsedItems = Array.isArray(json) ? json : [];
      } else if (file.name.toLowerCase().endsWith(".csv")) {
        const rows = parseCsvRows(text);
        if (rows.length > 1) {
          const headers = rows[0].map((h) => cleanCell(h).toLowerCase());

          const findHeaderIdx = (candidates: string[]) => {
            for (const cand of candidates) {
              const idx = headers.indexOf(cand);
              if (idx !== -1) return idx;
            }
            return -1;
          };

          const urlIdx = findHeaderIdx([
            "url",
            "link",
            "video_url",
            "video url",
            "video link",
            "youtube_url",
            "youtube url",
          ]);
          const titleIdx = findHeaderIdx([
            "title",
            "video_title",
            "video title",
            "song_title",
            "song title",
            "name",
            "track",
          ]);
          const channelIdx = findHeaderIdx([
            "channel",
            "artist",
            "creator",
            "author",
            "uploader",
            "channel_name",
            "channel name",
          ]);
          const durIdx = findHeaderIdx(["duration", "length", "time"]);
          const viewsIdx = findHeaderIdx(["views", "view_count", "views_count"]);
          const kwIdx = findHeaderIdx(["keyword", "keywords", "category", "tag", "tags"]);
          const thumbIdx = findHeaderIdx(["thumbnail", "thumbnail_url", "thumb", "image"]);

          for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            const url = cleanCell(row[urlIdx !== -1 ? urlIdx : 1]);
            if (url && url.startsWith("http")) {
              parsedItems.push({
                url,
                title: titleIdx !== -1 ? cleanCell(row[titleIdx]) : undefined,
                channel: channelIdx !== -1 ? cleanCell(row[channelIdx]) : undefined,
                duration: durIdx !== -1 ? cleanCell(row[durIdx]) : undefined,
                views: viewsIdx !== -1 ? cleanCell(row[viewsIdx]) : undefined,
                keyword: kwIdx !== -1 ? cleanCell(row[kwIdx]) : undefined,
                thumbnail: thumbIdx !== -1 ? cleanCell(row[thumbIdx]) : undefined,
              });
            }
          }
        }
      } else {
        // .txt (one URL per line)
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.startsWith("http"));
        parsedItems = lines.map((url) => ({ url }));
      }

      setBatchPreviewItems(parsedItems);
    } catch (err: any) {
      setBatchError(`Failed to parse file: ${err.message}`);
    }
  };

  // Multi-Select and Delete States
  const [selectedVideoIds, setSelectedVideoIds] = useState<number[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Link-Paste Video Publisher States
  const [pastedUrl, setPastedUrl] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [category, setCategory] = useState("Electronic & EDM");
  const [resolution, setResolution] = useState("4K 60FPS");
  const [duration, setDuration] = useState("03:45");
  const [tagsInput, setTagsInput] = useState("Official Music Video, 4K Audio, Studio Master");
  const [hashtagsInput, setHashtagsInput] = useState(
    "#musicvideo #songs #4kstream #lossless"
  );
  const [creatorName, setCreatorName] = useState("Vortex Music Studio");
  const [isFeatured, setIsFeatured] = useState(true);
  const [previewFrames, setPreviewFrames] = useState<string[]>([]);
  const [publishingVideo, setPublishingVideo] = useState(false);
  const [justPublishedVideo, setJustPublishedVideo] = useState<Video | null>(
    null
  );
  const [probeInfo, setProbeInfo] = useState<string | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [deleteToast, setDeleteToast] = useState<string | null>(null);

  // Category Manager States
  const [newCatName, setNewCatName] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);
  const [categoryFeedback, setCategoryFeedback] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<{ oldName: string; newName: string } | null>(null);

  // Ad Management States
  const [adMasterLoading, setAdMasterLoading] = useState(false);
  const [adFeedback, setAdFeedback] = useState<string | null>(null);
  const [editingAd, setEditingAd] = useState<AdCampaign | null>(null);
  const [isAdFormOpen, setIsAdFormOpen] = useState(false);
  const [savingAd, setSavingAd] = useState(false);

  // Ad Form Fields
  const [adZone, setAdZone] = useState("in_feed_native");
  const [adSponsorName, setAdSponsorName] = useState("");
  const [adHeadline, setAdHeadline] = useState("");
  const [adSubtext, setAdSubtext] = useState("");
  const [adCtaText, setAdCtaText] = useState("Claim Offer");
  const [adTargetUrl, setAdTargetUrl] = useState("https://");
  const [adBadgeText, setAdBadgeText] = useState("SPONSORED");
  const [adAccentColor, setAdAccentColor] = useState("#FF9000");
  const [adMediaUrl, setAdMediaUrl] = useState("");
  const [adIsActive, setAdIsActive] = useState(true);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  // Blog Publisher States
  const [blogTitle, setBlogTitle] = useState("");
  const [blogCategory, setBlogCategory] = useState("Platform Updates");
  const [blogExcerpt, setBlogExcerpt] = useState("");
  const [blogCover, setBlogCover] = useState(
    "https://images.pexels.com/photos/28122495/pexels-photo-28122495.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200"
  );
  const [blogTags, setBlogTags] = useState("Release Notes, 4K Streaming, Admin");
  const [blogContent, setBlogContent] = useState("");
  const [publishingBlog, setPublishingBlog] = useState(false);
  const [blogSuccessMsg, setBlogSuccessMsg] = useState<string | null>(null);

  const handleExtractFromUrl = async (targetUrl?: string) => {
    const urlToUse = (targetUrl ?? pastedUrl).trim();
    if (!urlToUse) return;
    setPastedUrl(urlToUse);
    setExtracting(true);
    setJustPublishedVideo(null);
    setProbeInfo(null);

    try {
      const res = await fetch("/api/admin/extract-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlToUse }),
      });
      if (res.ok) {
        const { extracted } = await res.json();
        if (extracted) {
          setTitle(extracted.title || "");
          setSubtitle(extracted.subtitle || "");
          setDescription(extracted.description || "");
          setThumbnailUrl(extracted.thumbnailUrl || "");
          setCategory(extracted.category || "Sci-Fi & Cyberpunk");
          setResolution(extracted.resolution || "4K 60FPS");
          setDuration(extracted.duration || "03:45");
          if (Array.isArray(extracted.tags)) {
            setTagsInput(extracted.tags.join(", "));
          }
          if (Array.isArray(extracted.hashtags)) {
            setHashtagsInput(extracted.hashtags.join(" "));
          }
          if (Array.isArray(extracted.previewFrames)) {
            setPreviewFrames(extracted.previewFrames);
          }
          if (extracted.creatorName) {
            setCreatorName(extracted.creatorName);
          }
        }
      }
    } finally {
      setExtracting(false);
    }
  };

  // Capture frame from live <video> if CORS permits
  const handleCaptureVideoFrame = () => {
    const vid = previewVideoRef.current;
    if (!vid) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = vid.videoWidth || 1280;
      canvas.height = vid.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        if (dataUrl && dataUrl.startsWith("data:image")) {
          setThumbnailUrl(dataUrl);
          setProbeInfo("Captured live frame from video stream as thumbnail ✓");
        }
      }
    } catch {
      setProbeInfo(
        "Stream uses external CDN CORS — using high-contrast extracted thumbnail ✓"
      );
    }
  };

  const handlePublishVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedUrl.trim()) return;
    setPublishingVideo(true);

    try {
      const res = await fetch("/api/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title || "Direct Link Cinema Stream",
          subtitle:
            subtitle || "Published via VortexPlay Instant Link-Paste Engine",
          description,
          videoUrl: pastedUrl.trim(),
          thumbnailUrl:
            thumbnailUrl ||
            "https://images.pexels.com/photos/28122495/pexels-photo-28122495.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          previewFrames,
          duration,
          resolution,
          category,
          tags: tagsInput
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          hashtags: hashtagsInput
            .split(/[\s,]+/)
            .map((h) => h.trim())
            .filter(Boolean)
            .map((h) => (h.startsWith("#") ? h : `#${h}`)),
          creatorName,
          isFeatured,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.video) {
          onVideoPublished(data.video);
          setJustPublishedVideo(data.video);
        }
      }
    } finally {
      setPublishingVideo(false);
    }
  };

  const handlePublishBlogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blogTitle.trim() || !blogContent.trim()) return;
    setPublishingBlog(true);
    try {
      const res = await fetch("/api/blogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: blogTitle.trim(),
          category: blogCategory,
          excerpt: blogExcerpt.trim(),
          coverImage: blogCover.trim(),
          tags: blogTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          content: blogContent.trim(),
          authorName: currentUser?.username || "VortexAdmin",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.blog) {
          onBlogPublished(data.blog);
          setBlogTitle("");
          setBlogExcerpt("");
          setBlogContent("");
          setBlogSuccessMsg(`Published "${data.blog.title}" to Blog section ✓`);
          setTimeout(() => setBlogSuccessMsg(null), 4000);
        }
      }
    } finally {
      setPublishingBlog(false);
    }
  };

  // Ad Management Handlers
  const activeAdsCount = ads.filter((a) => a.isActive).length;
  const allAdsAreActive = ads.length > 0 && activeAdsCount === ads.length;
  const allAdsArePaused = ads.length > 0 && activeAdsCount === 0;

  const handleOpenCreateAd = () => {
    setEditingAd(null);
    setAdZone("in_feed_native");
    setAdSponsorName("");
    setAdHeadline("");
    setAdSubtext("");
    setAdCtaText("Explore Now");
    setAdTargetUrl("https://");
    setAdBadgeText("SPONSORED");
    setAdAccentColor("#FF9000");
    setAdMediaUrl("");
    setAdIsActive(true);
    setIsAdFormOpen(true);
  };

  const handleOpenEditAd = (ad: AdCampaign) => {
    setEditingAd(ad);
    setAdZone(ad.zone);
    setAdSponsorName(ad.sponsorName);
    setAdHeadline(ad.headline);
    setAdSubtext(ad.subtext);
    setAdCtaText(ad.ctaText);
    setAdTargetUrl(ad.targetUrl);
    setAdBadgeText(ad.badgeText || "SPONSORED");
    setAdAccentColor(ad.accentColor || "#FF9000");
    setAdMediaUrl(ad.mediaUrl || "");
    setAdIsActive(ad.isActive);
    setIsAdFormOpen(true);
  };

  const handleSaveAdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adSponsorName.trim() || !adHeadline.trim() || !adTargetUrl.trim()) return;

    setSavingAd(true);
    setAdFeedback(null);

    const payload: Partial<AdCampaign> = {
      zone: adZone,
      sponsorName: adSponsorName.trim(),
      headline: adHeadline.trim(),
      subtext: adSubtext.trim(),
      ctaText: adCtaText.trim() || "Learn More",
      targetUrl: adTargetUrl.trim(),
      badgeText: adBadgeText.trim() || "SPONSORED",
      accentColor: adAccentColor.trim() || "#FF9000",
      mediaUrl: adMediaUrl.trim() || null,
      isActive: adIsActive,
    };

    let ok = false;
    if (editingAd) {
      ok = await onUpdateAd(editingAd.id, payload);
      if (ok) {
        setAdFeedback(`Updated ad "${payload.headline}" successfully ✓`);
        setIsAdFormOpen(false);
      } else {
        setAdFeedback("Failed to update ad placement.");
      }
    } else {
      ok = await onCreateAd(payload);
      if (ok) {
        setAdFeedback(`Created new ad placement "${payload.headline}" successfully ✓`);
        setIsAdFormOpen(false);
      } else {
        setAdFeedback("Failed to create ad placement.");
      }
    }
    setSavingAd(false);
    setTimeout(() => setAdFeedback(null), 4000);
  };

  const handleMasterToggleAll = async (enable: boolean) => {
    setAdMasterLoading(true);
    setAdFeedback(null);
    const ok = await onToggleAllAds(enable);
    setAdMasterLoading(false);
    if (ok) {
      setAdFeedback(
        enable
          ? "All ad placements turned ON (Live across all pages) ✓"
          : "All ad placements turned OFF (Master Kill Switch Active) ✓"
      );
    } else {
      setAdFeedback("Failed to update global ad status.");
    }
    setTimeout(() => setAdFeedback(null), 4000);
  };

  const handleDeleteAdClick = async (ad: AdCampaign) => {
    if (
      window.confirm(
        `Permanently delete ad placement "${ad.headline}" (${ad.sponsorName})? This cannot be undone.`
      )
    ) {
      const ok = await onDeleteAd(ad.id);
      if (ok) {
        setAdFeedback(`Deleted ad "${ad.headline}" ✓`);
        setTimeout(() => setAdFeedback(null), 3500);
      } else {
        setAdFeedback("Failed to delete ad.");
      }
    }
  };

  const handleDeleteCategoryClick = async (cat: string) => {
    if (allCategories.length <= 1) {
      alert("You cannot delete all categories. At least one genre must remain.");
      return;
    }
    if (
      window.confirm(
        `Permanently delete category "${cat}"? Any songs in this genre will be safely moved to default.`
      )
    ) {
      setSavingCategory(true);
      const ok = await onDeleteCategory(cat);
      setSavingCategory(false);
      if (ok) {
        setCategoryFeedback(`Deleted genre "${cat}" successfully ✓`);
        setTimeout(() => setCategoryFeedback(null), 4000);
      } else {
        setCategoryFeedback(`Failed to delete category "${cat}".`);
      }
    }
  };

  const handleUpdateCategorySubmit = async (oldName: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) {
      setEditingCategory(null);
      return;
    }
    setSavingCategory(true);
    const ok = await onUpdateCategory(oldName, trimmed);
    setSavingCategory(false);
    if (ok) {
      setCategoryFeedback(`Renamed genre "${oldName}" to "${trimmed}" ✓`);
      setEditingCategory(null);
      setTimeout(() => setCategoryFeedback(null), 4000);
    } else {
      setCategoryFeedback(`Failed to rename genre "${oldName}".`);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Studio Header & Admin Security Banner */}
      <div className="rounded-2xl border border-[#FF9000]/40 bg-gradient-to-r from-[#141419] via-[#1C1812] to-[#141419] p-4 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FF9000]/15 border border-[#FF9000]/40 px-3 py-1 font-mono text-xs font-bold text-[#FF9000] mb-2">
              <Sparkles className="h-3.5 w-3.5" />
              <span>VORTEX MUSIC STUDIO • ADMIN CONTROLLER</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              Music Video & Song Link Publisher, Genres & Studio
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-zinc-400">
              Publish any music video or audio stream simply by pasting its public link —
              auto-probes audio waveforms, thumbnail covers, and lossless player stream.
            </p>
          </div>

          {/* Secure Admin Session Status Card (No sensitive credentials exposed) */}
          <div className="rounded-xl border border-white/15 bg-[#0B0B0E]/90 p-3.5 font-mono text-xs space-y-1.5 shrink-0">
            <div className="flex items-center justify-between gap-4">
              <span className="font-bold text-[#00F0FF] uppercase text-[11px]">
                Admin Console Access
              </span>
              {currentUser?.role === "admin" ? (
                <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                  AUTHENTICATED
                </span>
              ) : (
                <button
                  onClick={onOpenAuthModal}
                  className="rounded-lg bg-[#FF9000] px-2.5 py-1 text-[11px] font-bold text-[#0B0B0E] cursor-pointer hover:bg-[#ffa834]"
                >
                  Sign In as Admin
                </button>
              )}
            </div>
            <div className="text-zinc-400 text-[11px]">
              Status: <span className="text-white font-semibold">{currentUser?.role === "admin" ? "Active Admin Session" : "Viewer Mode (Sign-in required for admin writes)"}</span>
            </div>
            <div className="text-zinc-500 text-[10px]">
              Encrypted Scrypt Authentication & Signed HTTP-Only Cookies
            </div>
          </div>
        </div>

        {/* Studio Navigation Tabs */}
        <div className="mt-5 flex flex-wrap gap-2 pt-4 border-t border-white/10">
          <button
            onClick={() => setActiveTab("link_publisher")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
              activeTab === "link_publisher"
                ? "bg-[#FF9000] text-[#0B0B0E] shadow-lg shadow-[#FF9000]/25"
                : "bg-[#0B0B0E] text-zinc-300 border border-white/10 hover:border-[#FF9000]/50"
            }`}
          >
            <Link2 className="h-4 w-4" />
            <span>1. Paste Link & Publish</span>
          </button>

          <button
            onClick={() => setActiveTab("batch_uploader")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
              activeTab === "batch_uploader"
                ? "bg-[#FF9000] text-[#0B0B0E] shadow-lg shadow-[#FF9000]/25"
                : "bg-[#0B0B0E] text-zinc-300 border border-white/10 hover:border-[#FF9000]/50"
            }`}
          >
            <Upload className="h-4 w-4" />
            <span>2. Batch File Upload (.txt, .json, .csv)</span>
          </button>

          <button
            onClick={() => setActiveTab("video_catalog")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
              activeTab === "video_catalog"
                ? "bg-[#FF9000] text-[#0B0B0E]"
                : "bg-[#0B0B0E] text-zinc-300 border border-white/10 hover:border-[#FF9000]/50"
            }`}
          >
            <Film className="h-4 w-4" />
            <span>2. Song Library ({videos.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("category_manager")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
              activeTab === "category_manager"
                ? "bg-[#FF9000] text-[#0B0B0E]"
                : "bg-[#0B0B0E] text-zinc-300 border border-white/10 hover:border-[#FF9000]/50"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>3. Music Genres & Categories ({allCategories.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("blog_publisher")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
              activeTab === "blog_publisher"
                ? "bg-[#FF9000] text-[#0B0B0E]"
                : "bg-[#0B0B0E] text-zinc-300 border border-white/10 hover:border-[#FF9000]/50"
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>4. Blog & Updates ({blogs.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("ad_manager")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
              activeTab === "ad_manager"
                ? "bg-[#FF9000] text-[#0B0B0E]"
                : "bg-[#0B0B0E] text-zinc-300 border border-white/10 hover:border-[#FF9000]/50"
            }`}
          >
            <Megaphone className="h-4 w-4" />
            <span>5. Ad Placements ({ads.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: INSTANT LINK-PASTE VIDEO PUBLISHER */}
      {activeTab === "link_publisher" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Columns: Link Input & Auto-Populated Form */}
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Link2 className="h-5 w-5 text-[#FF9000]" />
                <span>Paste Public Video Link to Publish Instantly</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Copy any public video URL (.mp4, .webm, YouTube link, or CDN
                stream) and paste it below. It will automatically generate the
                thumbnail preview and make it playable in the site player.
              </p>
            </div>

            {/* Step 1: Paste URL Bar */}
            <div className="space-y-2.5">
              <label className="block font-mono text-xs font-bold uppercase text-[#00F0FF]">
                Step 1: Paste Public Video URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  required
                  placeholder="https://commondatastorage.googleapis.com/.../BigBuckBunny.mp4 or YouTube URL"
                  value={pastedUrl}
                  onChange={(e) => setPastedUrl(e.target.value)}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData("text");
                    if (pasted && pasted.startsWith("http")) {
                      setTimeout(() => handleExtractFromUrl(pasted), 100);
                    }
                  }}
                  className="flex-1 rounded-xl border border-[#00F0FF]/40 bg-[#0B0B0E] px-4 py-3 font-mono text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-[#FF9000] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleExtractFromUrl()}
                  disabled={extracting || !pastedUrl.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00F0FF] hover:bg-[#33f3ff] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer disabled:opacity-50"
                >
                  {extracting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Extracting...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Extract & Preview</span>
                    </>
                  )}
                </button>
              </div>

              {/* Quick 1-Click Sample Public Video Links */}
              <div className="pt-1">
                <div className="font-mono text-[11px] text-zinc-400 mb-1.5">
                  Or click a public sample stream URL below to auto-paste &
                  test immediately:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_PUBLIC_VIDEO_LINKS.map((item) => (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => handleExtractFromUrl(item.url)}
                      className="rounded-lg border border-white/10 bg-[#0B0B0E] hover:border-[#FF9000] hover:text-[#FF9000] px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition cursor-pointer"
                    >
                      + {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Step 2: Review / Customize Extracted Metadata & Publish */}
            <form onSubmit={handlePublishVideoSubmit} className="space-y-4 pt-3 border-t border-white/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Video Title (SEO Optimized)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Big Buck Bunny: 4K 60FPS Open Movie Remaster"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3.5 py-2.5 text-sm text-white focus:border-[#FF9000] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Subtitle / Technical Tagline
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. High-Bitrate 60FPS Direct Link Cinema Stream"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3.5 py-2 text-xs text-[#00F0FF] focus:border-[#FF9000] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-zinc-300">
                      Music Category / Genre
                    </label>
                    <button
                      type="button"
                      onClick={() => setActiveTab("category_manager")}
                      className="font-mono text-[10px] text-[#00F0FF] hover:underline cursor-pointer"
                    >
                      + Add New Genre
                    </button>
                  </div>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3 py-2.5 text-xs text-white focus:border-[#FF9000] focus:outline-none"
                  >
                    {allCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Resolution Badge
                    </label>
                    <input
                      type="text"
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3 py-2.5 font-mono text-xs text-[#FF9000] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Duration
                    </label>
                    <input
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3 py-2.5 font-mono text-xs text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Thumbnail Image URL (Auto-extracted or Custom)
                  </label>
                  <input
                    type="text"
                    value={thumbnailUrl}
                    onChange={(e) => setThumbnailUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3.5 py-2 font-mono text-xs text-zinc-300 focus:border-[#FF9000] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Description & Scene Notes
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Detailed description for viewers and search engines..."
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] p-3 text-xs text-zinc-200 focus:border-[#FF9000] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    SEO Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Hashtags (space separated)
                  </label>
                  <input
                    type="text"
                    value={hashtagsInput}
                    onChange={(e) => setHashtagsInput(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3 py-2 font-mono text-xs text-[#00F0FF]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="accent-[#FF9000]"
                  />
                  <span>Pin to Featured / Top Discovery Feed</span>
                </label>

                <button
                  type="submit"
                  disabled={publishingVideo || !pastedUrl.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF9000] hover:bg-[#ffa424] px-6 py-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#0B0B0E] shadow-lg shadow-[#FF9000]/30 transition cursor-pointer disabled:opacity-50"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>
                    {publishingVideo
                      ? "Publishing Stream..."
                      : "Publish Video via Link Now"}
                  </span>
                </button>
              </div>
            </form>

            {/* Instant Success Banner with "Click to Play Now" and "Delete Video" */}
            {justPublishedVideo && (
              <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold uppercase text-emerald-400">
                      Video Published Successfully via Link!
                    </div>
                    <div className="text-sm font-bold text-white">
                      {justPublishedVideo.title}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onSelectVideoToPlay(justPublishedVideo)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 px-3.5 py-2 text-xs font-extrabold uppercase text-[#0B0B0E] transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-[#0B0B0E]" />
                    <span>Play Now</span>
                  </button>
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          `Delete recently published video "${justPublishedVideo.title}"?`
                        )
                      ) {
                        onDeleteVideo(justPublishedVideo.id);
                        setJustPublishedVideo(null);
                        setDeleteToast(`Deleted "${justPublishedVideo.title}"`);
                        setTimeout(() => setDeleteToast(null), 3500);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/30 px-3 py-2 text-xs font-bold text-rose-300 transition cursor-pointer"
                    title="Delete this newly added video"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            )}

            {/* Quick Delete / Recent Videos on Tab 1 */}
            {videos.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase text-zinc-400">
                    Recent Videos ({videos.length} Total) — Quick Delete
                  </span>
                  <button
                    onClick={() => setActiveTab("video_catalog")}
                    className="font-mono text-[11px] text-[#00F0FF] hover:underline cursor-pointer"
                  >
                    View All in Library →
                  </button>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {videos.slice(0, 5).map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-[#141419] p-2 hover:border-white/15 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="h-10 w-16 shrink-0 rounded object-cover"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {v.title}
                          </div>
                          <div className="font-mono text-[10px] text-zinc-500 truncate">
                            {v.category} • {v.resolution}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onSelectVideoToPlay(v)}
                          className="rounded bg-[#FF9000] px-2 py-1 text-[11px] font-bold text-[#0B0B0E] cursor-pointer"
                        >
                          Play
                        </button>
                        <button
                          onClick={() => {
                            if (
                              window.confirm(
                                `Permanently delete "${v.title}"?`
                              )
                            ) {
                              onDeleteVideo(v.id);
                              setDeleteToast(`Deleted "${v.title}"`);
                              setTimeout(() => setDeleteToast(null), 3500);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/30 px-2 py-1 text-[11px] font-bold text-rose-300 transition cursor-pointer"
                          title="Delete Video"
                        >
                          <Trash2 className="h-3 w-3 text-rose-400" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 Columns: Live Thumbnail & Playable Stream Preview Card */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase text-[#FF9000]">
                  Live Link Preview & Stream Probe
                </span>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                  {pastedUrl ? "LINK READY" : "WAITING FOR LINK"}
                </span>
              </div>

              {/* Preview Box */}
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/15 bg-[#0B0B0E]">
                {pastedUrl ? (
                  previewPlaying ? (
                    pastedUrl.includes("youtube.com") ||
                    pastedUrl.includes("youtu.be") ? (
                      <iframe
                        src={`https://www.youtube.com/embed/${
                          pastedUrl.match(
                            /(?:v=|youtu\.be\/|shorts\/)([^"&?/\s]{11})/
                          )?.[1] || ""
                        }?autoplay=1`}
                        className="h-full w-full border-0"
                        allow="autoplay; encrypted-media; fullscreen"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        ref={previewVideoRef}
                        src={pastedUrl}
                        poster={thumbnailUrl}
                        controls
                        autoPlay
                        playsInline
                        crossOrigin="anonymous"
                        onLoadedMetadata={(e) => {
                          const dur = e.currentTarget.duration;
                          const w = e.currentTarget.videoWidth;
                          const h = e.currentTarget.videoHeight;
                          if (dur && Number.isFinite(dur)) {
                            setDuration(formatDurationSeconds(dur));
                          }
                          if (w && h) {
                            setProbeInfo(
                              `Detected Native Stream: ${w}x${h}px • Duration ${formatDurationSeconds(
                                dur
                              )}`
                            );
                          }
                        }}
                        className="h-full w-full object-contain"
                      />
                    )
                  ) : (
                    <div
                      onClick={() => setPreviewPlaying(true)}
                      className="group relative h-full w-full cursor-pointer"
                    >
                      <img
                        src={
                          thumbnailUrl ||
                          "https://images.pexels.com/photos/28122495/pexels-photo-28122495.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200"
                        }
                        alt={title || "Video Thumbnail Preview"}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-2 transition group-hover:bg-black/25">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FF9000] text-[#0B0B0E] shadow-xl shadow-[#FF9000]/40 transition group-hover:scale-110">
                          <Play className="h-6 w-6 fill-[#0B0B0E] ml-0.5" />
                        </div>
                        <span className="rounded-full bg-black/85 px-3 py-1 font-mono text-xs font-bold text-white border border-white/15">
                          Click to Test Play Pasted Link
                        </span>
                      </div>
                      <div className="absolute top-2 left-2 rounded bg-black/85 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FF9000]">
                        {resolution}
                      </div>
                      <div className="absolute bottom-2 right-2 rounded bg-black/85 px-2 py-0.5 font-mono text-xs font-bold text-white">
                        {duration}
                      </div>
                    </div>
                  )
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-zinc-500">
                    <Link2 className="h-10 w-10 mb-2 text-zinc-600" />
                    <p className="text-xs font-bold text-zinc-400">
                      Paste any public video link on the left or click a sample
                      link to preview thumbnail & playback here.
                    </p>
                  </div>
                )}
              </div>

              {/* Action buttons for preview */}
              {pastedUrl && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewPlaying((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-[#FF9000]" />
                    <span>
                      {previewPlaying
                        ? "Show Thumbnail Cover"
                        : "Play Stream in Preview"}
                    </span>
                  </button>

                  {previewPlaying && (
                    <button
                      type="button"
                      onClick={handleCaptureVideoFrame}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#00F0FF]/40 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 px-3 py-1.5 text-xs font-bold text-[#00F0FF] transition cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Capture Frame as Thumbnail</span>
                    </button>
                  )}
                </div>
              )}

              {probeInfo && (
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 font-mono text-[11px] text-emerald-300">
                  {probeInfo}
                </div>
              )}

              {/* Card Metadata Preview */}
              <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-3.5 space-y-1.5">
                <div className="font-mono text-[10px] uppercase text-zinc-500">
                  Feed Card Appearance Preview
                </div>
                <div className="text-sm font-bold text-white line-clamp-2">
                  {title || "Your Video Title Will Appear Here"}
                </div>
                <div className="text-xs text-[#00F0FF] line-clamp-1">
                  {subtitle || "Subtitle & stream quality metadata"}
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {hashtagsInput
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 4)
                    .map((h) => (
                      <span
                        key={h}
                        className="font-mono text-[10px] text-zinc-400"
                      >
                        {h}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1.5: BATCH UPLOADER */}
      {activeTab === "batch_uploader" && (
        <div className="rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Upload className="h-5 w-5 text-[#FF9000]" />
                <span>Batch Music Video Importer</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Upload URL lists via <strong>.txt</strong>, <strong>.json</strong>, or <strong>.csv</strong> files. Metadata is parsed and synced directly into your catalog.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#FF9000]/10 text-[#FF9000] border border-[#FF9000]/30">
              Auto oEmbed Extraction
            </span>
          </div>

          {/* Upload Box */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const droppedFile = e.dataTransfer.files?.[0];
                  if (droppedFile) {
                    await handleProcessBatchFile(droppedFile);
                  }
                }}
                className="rounded-xl border-2 border-dashed border-white/15 hover:border-[#FF9000]/60 bg-[#0B0B0E]/60 p-6 text-center transition"
              >
                <input
                  type="file"
                  id="batch-file-input"
                  accept=".txt,.json,.csv"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      await handleProcessBatchFile(file);
                    }
                  }}
                />

                <label
                  htmlFor="batch-file-input"
                  className="flex flex-col items-center justify-center cursor-pointer space-y-3"
                >
                  <div className="h-12 w-12 rounded-2xl bg-[#FF9000]/10 flex items-center justify-center text-[#FF9000]">
                    <Upload className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white hover:text-[#FF9000]">
                      Click to choose file
                    </span>
                    <span className="text-xs text-zinc-400"> or drag and drop</span>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Supports <strong>.txt</strong> (URL list), <strong>.json</strong>, and <strong>.csv</strong> (with url, title, channel columns)
                  </p>
                </label>
              </div>

              {batchFile && (
                <div className="flex items-center justify-between rounded-xl bg-[#0B0B0E] p-3 border border-white/10">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-[#FF9000]" />
                    <div>
                      <p className="text-xs font-bold text-white">{batchFile.name}</p>
                      <p className="text-[10px] text-zinc-400">
                        {(batchFile.size / 1024).toFixed(1)} KB • {batchPreviewItems.length} videos detected
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setBatchFile(null);
                      setBatchPreviewItems([]);
                      setBatchResults(null);
                    }}
                    className="text-xs text-zinc-400 hover:text-red-400 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Default Category Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase text-zinc-300">
                  Assign Category to Imported Songs
                </label>
                <select
                  value={batchCategory}
                  onChange={(e) => setBatchCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3.5 py-2.5 text-xs text-white focus:border-[#FF9000] focus:outline-none"
                >
                  {allCategories.map((cName) => (
                    <option key={cName} value={cName}>
                      {cName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Actions */}
              <button
                disabled={batchUploading || batchPreviewItems.length === 0}
                onClick={async () => {
                  if (batchPreviewItems.length === 0) return;
                  setBatchUploading(true);
                  setBatchError(null);
                  setBatchResults(null);

                  try {
                    // Send in chunks of 25 for safe serverless execution
                    const CHUNK_SIZE = 25;
                    let totalSuccess = 0;
                    let totalFailed = 0;

                    for (let i = 0; i < batchPreviewItems.length; i += CHUNK_SIZE) {
                      const chunk = batchPreviewItems.slice(i, i + CHUNK_SIZE);
                      setBatchProgress({ current: Math.min(i + CHUNK_SIZE, batchPreviewItems.length), total: batchPreviewItems.length });

                      const res = await fetch("/api/admin/batch-import", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          items: chunk,
                          defaultCategory: batchCategory,
                        }),
                      });

                      if (!res.ok) {
                        const errData = await res.json();
                        throw new Error(errData.error || "Batch request failed");
                      }

                      const data = await res.json();
                      totalSuccess += data.successCount || 0;
                      totalFailed += data.failedCount || 0;
                    }

                    setBatchResults({
                      total: batchPreviewItems.length,
                      successCount: totalSuccess,
                      failedCount: totalFailed,
                    });
                    if (typeof window !== "undefined") {
                      window.location.reload();
                    }
                  } catch (err: any) {
                    setBatchError(err.message || "Failed to complete batch upload");
                  } finally {
                    setBatchUploading(false);
                    setBatchProgress(null);
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF9000] py-3 text-xs font-black uppercase text-[#0B0B0E] shadow-lg shadow-[#FF9000]/20 hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {batchUploading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Importing ({batchProgress?.current || 0} / {batchProgress?.total || batchPreviewItems.length})...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Start Batch Import ({batchPreviewItems.length} Tracks)</span>
                  </>
                )}
              </button>

              {batchError && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">
                  {batchError}
                </div>
              )}

              {batchResults && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 space-y-1">
                  <p className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    Batch Import Completed Successfully!
                  </p>
                  <p className="text-[11px] text-zinc-300">
                    Imported <strong>{batchResults.successCount}</strong> tracks into category &quot;{batchCategory}&quot;.
                    {batchResults.failedCount > 0 && ` (${batchResults.failedCount} failed)`}
                  </p>
                </div>
              )}
            </div>

            {/* Preview List */}
            <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#0B0B0E] p-4 flex flex-col h-[400px]">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <span className="text-xs font-bold text-white uppercase">Detected Queue Preview</span>
                <span className="text-[10px] text-zinc-400 font-mono">{batchPreviewItems.length} Items</span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 mt-3 pr-1 text-xs">
                {batchPreviewItems.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-center">
                    <Film className="h-8 w-8 mb-2 opacity-40" />
                    <p>Select or drop a .txt, .json, or .csv file to see queue</p>
                  </div>
                ) : (
                  batchPreviewItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-white/5 bg-[#141419] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-white truncate">
                          {item.title || item.url}
                        </p>
                        <p className="text-[10px] text-zinc-400 truncate">
                          {item.channel || "Auto-detecting artist"} {item.duration ? `• ${item.duration}` : ""}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono text-[#FF9000] shrink-0">#{idx + 1}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VIDEO CATALOG MANAGER */}
      {activeTab === "video_catalog" && (
        <div className="rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Published Video Catalog ({videos.length} Streams)
              </h2>
              <p className="text-xs text-zinc-400">
                Manage, play, feature, or delete any video stream from your library.
              </p>
            </div>
            <button
              onClick={() => setActiveTab("link_publisher")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF9000] px-3.5 py-2 text-xs font-extrabold uppercase text-[#0B0B0E] cursor-pointer self-start sm:self-auto"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>+ Paste New Video Link</span>
            </button>
          </div>

          {/* Delete Toast Notification */}
          {deleteToast && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs font-bold text-rose-300 flex items-center justify-between">
              <span>{deleteToast}</span>
              <button
                onClick={() => setDeleteToast(null)}
                className="text-rose-400 hover:text-white"
              >
                ✕
              </button>
            </div>
          )}

          {/* Catalog Search / Filter Input & Bulk Action Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Search video library by title, category, or URL..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-[#FF9000] focus:outline-none"
              />
              {catalogSearch && (
                <button
                  onClick={() => setCatalogSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Select All / Delete All Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  const filtered = videos.filter((v) => {
                    if (!catalogSearch.trim()) return true;
                    const q = catalogSearch.toLowerCase();
                    return (
                      v.title.toLowerCase().includes(q) ||
                      v.category.toLowerCase().includes(q) ||
                      v.videoUrl.toLowerCase().includes(q)
                    );
                  });
                  if (selectedVideoIds.length === filtered.length && filtered.length > 0) {
                    setSelectedVideoIds([]);
                  } else {
                    setSelectedVideoIds(filtered.map((v) => v.id));
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0B0B0E] px-3.5 py-2.5 text-xs font-bold text-zinc-300 hover:border-white/30 transition cursor-pointer"
              >
                <span>{selectedVideoIds.length > 0 ? `Deselect All` : `Select All`}</span>
              </button>

              {selectedVideoIds.length > 0 && (
                <button
                  disabled={isBulkDeleting}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        `Are you sure you want to permanently delete ${selectedVideoIds.length} selected video(s)?`
                      )
                    ) {
                      return;
                    }
                    setIsBulkDeleting(true);
                    try {
                      const res = await fetch("/api/videos", {
                        method: "DELETE",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ videoIds: selectedVideoIds }),
                      });
                      if (res.ok) {
                        setDeleteToast(`Deleted ${selectedVideoIds.length} selected videos`);
                        setSelectedVideoIds([]);
                        if (typeof window !== "undefined") {
                          window.location.reload();
                        }
                      } else {
                        const err = await res.json();
                        alert(err.error || "Failed to delete selected videos");
                      }
                    } catch (e: any) {
                      alert(e.message || "Failed to delete");
                    } finally {
                      setIsBulkDeleting(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-600/25 hover:bg-rose-500 transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Selected ({selectedVideoIds.length})</span>
                </button>
              )}

              <button
                disabled={isBulkDeleting || videos.length === 0}
                onClick={async () => {
                  const confirmText = prompt(
                    `DANGER: To delete ALL ${videos.length} videos in library, type "DELETE ALL" below:`
                  );
                  if (confirmText !== "DELETE ALL") {
                    if (confirmText !== null) alert("Confirmation did not match. Operation cancelled.");
                    return;
                  }
                  setIsBulkDeleting(true);
                  try {
                    const res = await fetch("/api/videos", {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ deleteAll: true }),
                    });
                    if (res.ok) {
                      setDeleteToast("All videos deleted successfully");
                      setSelectedVideoIds([]);
                      if (typeof window !== "undefined") {
                        window.location.reload();
                      }
                    } else {
                      const err = await res.json();
                      alert(err.error || "Failed to delete all videos");
                    }
                  } catch (e: any) {
                    alert(e.message || "Failed to delete");
                  } finally {
                    setIsBulkDeleting(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs font-bold text-rose-400 hover:bg-rose-500/20 transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete All ({videos.length})</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {videos
              .filter((v) => {
                if (!catalogSearch.trim()) return true;
                const q = catalogSearch.toLowerCase();
                return (
                  v.title.toLowerCase().includes(q) ||
                  v.category.toLowerCase().includes(q) ||
                  v.videoUrl.toLowerCase().includes(q)
                );
              })
              .map((v) => (
                <div
                  key={v.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3 transition ${
                    selectedVideoIds.includes(v.id)
                      ? "border-[#FF9000] bg-[#FF9000]/5"
                      : "border-white/10 bg-[#0B0B0E] hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedVideoIds.includes(v.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedVideoIds((prev) => [...prev, v.id]);
                        } else {
                          setSelectedVideoIds((prev) => prev.filter((id) => id !== v.id));
                        }
                      }}
                      className="h-4 w-4 rounded accent-[#FF9000] cursor-pointer shrink-0"
                    />
                    <img
                      src={v.thumbnailUrl}
                      alt={v.title}
                      className="h-16 w-28 shrink-0 rounded-lg object-cover border border-white/10"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#FF9000]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FF9000]">
                          {v.resolution}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-400">
                          {v.category}
                        </span>
                        {v.isFeatured && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                            FEATURED
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-white truncate mt-0.5">
                        {v.title}
                      </h4>
                      <p className="font-mono text-[11px] text-zinc-500 truncate">
                        Link: {v.videoUrl}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button
                      onClick={() => onSelectVideoToPlay(v)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FF9000] px-3 py-1.5 text-xs font-extrabold text-[#0B0B0E] cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-[#0B0B0E]" />
                      <span>Play</span>
                    </button>
                    <button
                      onClick={() => onToggleFeaturedVideo(v.id)}
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-bold cursor-pointer ${
                        v.isFeatured
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                          : "border-white/10 bg-[#141419] text-zinc-400"
                      }`}
                    >
                      {v.isFeatured ? "★ Featured" : "☆ Feature"}
                    </button>
                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            `Permanently delete "${v.title}"? This cannot be undone.`
                          )
                        ) {
                          onDeleteVideo(v.id);
                          setDeleteToast(`Deleted "${v.title}"`);
                          setTimeout(() => setDeleteToast(null), 3500);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/30 px-3 py-1.5 text-xs font-bold text-rose-300 transition cursor-pointer"
                      title="Permanently Delete Video"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 3: CATEGORY & GENRE MANAGER */}
      {activeTab === "category_manager" && (
        <div className="rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#FF9000]" />
                <span>Music Genres & Taxonomy Manager</span>
              </h2>
              <p className="text-xs text-zinc-400">
                Manage the active music categories displayed across the platform. You can create new genres anytime.
              </p>
            </div>
            <button
              onClick={() => setActiveTab("link_publisher")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF9000] px-3.5 py-2 text-xs font-extrabold uppercase text-[#0B0B0E] cursor-pointer self-start sm:self-auto"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>+ Publish Song in Category</span>
            </button>
          </div>

          {/* Add Category Form */}
          <div className="rounded-xl border border-[#00F0FF]/30 bg-[#0B0B0E] p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#00F0FF] font-mono">
              Add New Music Category / Content Tag
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmed = newCatName.trim();
                if (!trimmed) return;
                setSavingCategory(true);
                setCategoryFeedback(null);
                const success = await onAddCategory(trimmed);
                setSavingCategory(false);
                if (success) {
                  setCategoryFeedback(`Added genre "${trimmed}" successfully! ✓`);
                  setNewCatName("");
                  setTimeout(() => setCategoryFeedback(null), 4000);
                } else {
                  setCategoryFeedback(`Failed to add category. It may already exist.`);
                }
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                required
                placeholder="e.g. K-Pop & J-Pop, Dark Ambient, Phonk, Reggae..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 rounded-xl border border-white/15 bg-[#141419] px-4 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-[#FF9000] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingCategory || !newCatName.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00F0FF] hover:bg-[#3bf4ff] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4" />
                <span>{savingCategory ? "Adding..." : "Add Genre"}</span>
              </button>
            </form>

            {categoryFeedback && (
              <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 p-2.5 text-xs font-bold text-emerald-400">
                {categoryFeedback}
              </div>
            )}
          </div>

          {/* Active Categories List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono font-bold uppercase text-zinc-400">
                Active Music Categories ({allCategories.length})
              </h3>
              <span className="text-[11px] text-zinc-500 font-mono">
                Click trash to delete or pencil to rename
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {allCategories.map((cat, idx) => {
                const songCount = videos.filter((v) => v.category === cat).length;
                const isEditing = editingCategory?.oldName === cat;

                return (
                  <div
                    key={cat}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0B0E] p-3 hover:border-white/25 transition group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FF9000]/15 font-mono text-[10px] font-bold text-[#FF9000]">
                        {idx + 1}
                      </span>

                      {isEditing ? (
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <input
                            type="text"
                            value={editingCategory.newName}
                            onChange={(e) =>
                              setEditingCategory({
                                ...editingCategory,
                                newName: e.target.value,
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                handleUpdateCategorySubmit(
                                  cat,
                                  editingCategory.newName
                                );
                              } else if (e.key === "Escape") {
                                setEditingCategory(null);
                              }
                            }}
                            autoFocus
                            className="w-full rounded border border-[#FF9000] bg-[#141419] px-2 py-1 text-xs text-white focus:outline-none"
                          />
                          <button
                            onClick={() =>
                              handleUpdateCategorySubmit(
                                cat,
                                editingCategory.newName
                              )
                            }
                            className="p-1 rounded bg-[#FF9000] text-[#0B0B0E] cursor-pointer hover:bg-[#ffa834]"
                            title="Save"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => setEditingCategory(null)}
                            className="p-1 rounded bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                            title="Cancel"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-bold text-white truncate block">
                            {cat}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">
                            {songCount} {songCount === 1 ? "song" : "songs"}
                          </span>
                        </div>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() =>
                            setEditingCategory({
                              oldName: cat,
                              newName: cat,
                            })
                          }
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                          title={`Rename genre "${cat}"`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteCategoryClick(cat)}
                          disabled={savingCategory}
                          className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 border border-transparent hover:border-rose-500/30 transition cursor-pointer disabled:opacity-50"
                          title={`Delete genre "${cat}"`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BLOG & UPDATES PUBLISHER */}
      {activeTab === "blog_publisher" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-6 space-y-4">
            <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#FF9000]" />
              <span>Publish New Blog Post / Platform Update</span>
            </h2>

            <form onSubmit={handlePublishBlogSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Article Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. New 4K 120FPS Cyberpunk & Drone Channels Added"
                  value={blogTitle}
                  onChange={(e) => setBlogTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Blog Category
                  </label>
                  <select
                    value={blogCategory}
                    onChange={(e) => setBlogCategory(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3 py-2.5 text-xs text-white"
                  >
                    {BLOG_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={blogTags}
                    onChange={(e) => setBlogTags(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3 py-2.5 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Cover Image URL
                </label>
                <input
                  type="text"
                  value={blogCover}
                  onChange={(e) => setBlogCover(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3.5 py-2 font-mono text-xs text-zinc-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Short Summary / Excerpt
                </label>
                <input
                  type="text"
                  placeholder="Brief 1-sentence summary for blog cards..."
                  value={blogExcerpt}
                  onChange={(e) => setBlogExcerpt(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] px-3.5 py-2 text-xs text-zinc-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Full Blog Post Content
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="Write your update announcement, category guide, or release notes..."
                  value={blogContent}
                  onChange={(e) => setBlogContent(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0B0E] p-3 text-xs sm:text-sm text-zinc-200"
                />
              </div>

              <button
                type="submit"
                disabled={publishingBlog}
                className="w-full rounded-xl bg-[#FF9000] hover:bg-[#ffa424] py-3 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer"
              >
                {publishingBlog ? "Publishing Article..." : "Publish Blog Article"}
              </button>

              {blogSuccessMsg && (
                <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 p-2.5 text-xs font-bold text-emerald-400">
                  {blogSuccessMsg}
                </div>
              )}
            </form>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-6 space-y-3">
            <h3 className="text-base font-extrabold text-white">
              Published Blog Posts ({blogs.length})
            </h3>
            <div className="space-y-2.5">
              {blogs.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0B0E] p-3"
                >
                  <div className="min-w-0">
                    <span className="rounded bg-[#00F0FF]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#00F0FF]">
                      {b.category}
                    </span>
                    <h4 className="text-sm font-bold text-white truncate mt-1">
                      {b.title}
                    </h4>
                    <p className="text-xs text-zinc-400 line-clamp-1">
                      {b.excerpt}
                    </p>
                  </div>
                  <button
                    onClick={() => onDeleteBlog(b.id)}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-400 hover:bg-rose-500/20 cursor-pointer shrink-0"
                    title="Delete Blog Post"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: AD PLACEMENTS MANAGER */}
      {activeTab === "ad_manager" && (
        <div className="rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-[#FF9000]" />
                <span>Site-Wide Sponsor & Ad Zone Controller</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Manage high-density ad placements across Top Leaderboard, In-Feed Native Grid, Under-Player Banner, and Sidebar zones.
              </p>
            </div>

            <button
              onClick={handleOpenCreateAd}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00F0FF] hover:bg-[#3bf4ff] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer self-start lg:self-auto shadow-lg shadow-[#00F0FF]/20"
            >
              <PlusCircle className="h-4 w-4" />
              <span>+ Create New Ad Placement</span>
            </button>
          </div>

          {/* 1-CLICK MASTER KILL-SWITCH & GLOBAL TOGGLE CONTROLLER */}
          <div className="rounded-2xl border border-white/15 bg-gradient-to-r from-[#0E0E12] via-[#16161D] to-[#0E0E12] p-4 sm:p-5 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white">
                    <Power className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-white">
                    1-Click Global Master Ad Switch
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold border ${
                      allAdsAreActive
                        ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                        : allAdsArePaused
                        ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                        : "bg-amber-500/20 text-amber-400 border-amber-500/40"
                    }`}
                  >
                    {allAdsAreActive
                      ? `ALL ADS LIVE (${activeAdsCount}/${ads.length})`
                      : allAdsArePaused
                      ? `ALL ADS OFF (0/${ads.length})`
                      : `${activeAdsCount}/${ads.length} ADS ACTIVE`}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  Instantly show or hide every sponsored banner and native ad placement across the entire site in a single click.
                </p>
              </div>

              {/* Master 1-Click Buttons */}
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  onClick={() => handleMasterToggleAll(false)}
                  disabled={adMasterLoading || allAdsArePaused}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-mono text-xs font-bold transition cursor-pointer border ${
                    allAdsArePaused
                      ? "bg-rose-950/40 text-rose-500/60 border-rose-900/40 opacity-60 cursor-not-allowed"
                      : "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40 hover:border-rose-500 active:scale-95"
                  }`}
                  title="Turn OFF all ads everywhere"
                >
                  <ToggleLeft className="h-4 w-4 text-rose-400" />
                  <span>{adMasterLoading ? "Updating..." : "⊘ Turn OFF All Ads"}</span>
                </button>

                <button
                  onClick={() => handleMasterToggleAll(true)}
                  disabled={adMasterLoading || allAdsAreActive}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-mono text-xs font-bold transition cursor-pointer border ${
                    allAdsAreActive
                      ? "bg-emerald-950/40 text-emerald-500/60 border-emerald-900/40 opacity-60 cursor-not-allowed"
                      : "bg-emerald-500 hover:bg-emerald-400 text-[#0B0B0E] border-emerald-400 shadow-lg shadow-emerald-500/25 active:scale-95"
                  }`}
                  title="Turn ON all ads everywhere"
                >
                  <ToggleRight className="h-4 w-4" />
                  <span>{adMasterLoading ? "Updating..." : "✓ Turn ON All Ads"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Feedback Toast */}
          {adFeedback && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs font-bold text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{adFeedback}</span>
            </div>
          )}

          {/* CREATE OR EDIT AD FORM (MODAL / DRAWER) */}
          {isAdFormOpen && (
            <div className="rounded-2xl border border-[#00F0FF]/40 bg-[#0B0B0E] p-4 sm:p-6 space-y-5 shadow-2xl animate-in fade-in">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#00F0FF]/20 text-[#00F0FF]">
                    {editingAd ? <Pencil className="h-4 w-4" /> : <PlusCircle className="h-4 w-4" />}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {editingAd ? `Edit Ad Placement: ${editingAd.headline}` : "Create New Ad Placement"}
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Customize sponsor brand, headline, target URL, and placement zone.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsAdFormOpen(false)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveAdSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Placement Zone
                    </label>
                    <select
                      value={adZone}
                      onChange={(e) => setAdZone(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#141419] px-3 py-2.5 text-xs text-white focus:border-[#00F0FF] focus:outline-none"
                    >
                      <option value="in_feed_native">In-Feed Native Grid Card</option>
                      <option value="leaderboard_top">Top Header Leaderboard (970x90)</option>
                      <option value="under_player">Theatre Mode Under-Player Banner</option>
                      <option value="sidebar_box">Watch Page Sidebar Box (300x250)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Sponsor / Brand Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sony Pro Audio, Spotify, Nebula VPN"
                      value={adSponsorName}
                      onChange={(e) => setAdSponsorName(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#141419] px-3 py-2.5 text-xs text-white focus:border-[#00F0FF] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Badge Text
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. SPONSORED, PARTNER, PROMO"
                      value={adBadgeText}
                      onChange={(e) => setAdBadgeText(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#141419] px-3 py-2.5 text-xs text-white focus:border-[#00F0FF] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Ad Headline
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Stream Unthrottled 4K Studio Audio — Zero ISP Bitrate Caps"
                      value={adHeadline}
                      onChange={(e) => setAdHeadline(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#141419] px-3 py-2.5 text-xs text-white focus:border-[#00F0FF] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Accent Theme Color
                    </label>
                    <div className="flex items-center gap-1.5">
                      {["#FF9000", "#00F0FF", "#10B981", "#EC4899", "#8B5CF6"].map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setAdAccentColor(color)}
                          className={`h-7 w-7 rounded-lg border-2 transition cursor-pointer ${
                            adAccentColor === color ? "border-white scale-110" : "border-transparent opacity-70"
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                      <input
                        type="text"
                        value={adAccentColor}
                        onChange={(e) => setAdAccentColor(e.target.value)}
                        className="w-20 rounded-lg border border-white/15 bg-[#141419] px-2 py-1 font-mono text-[11px] text-white focus:outline-none ml-1"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Description / Subtext
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="e.g. High-performance ultra-low latency nodes optimized for lossless audio and 4K music playback."
                    value={adSubtext}
                    onChange={(e) => setAdSubtext(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#141419] p-3 text-xs text-white focus:border-[#00F0FF] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Call to Action (CTA) Button
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Claim 3 Months Free, Listen Now, Shop Gear"
                      value={adCtaText}
                      onChange={(e) => setAdCtaText(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#141419] px-3 py-2.5 text-xs text-white focus:border-[#00F0FF] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Destination Link (Target URL)
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="https://example.com/special-offer"
                      value={adTargetUrl}
                      onChange={(e) => setAdTargetUrl(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#141419] px-3 py-2.5 text-xs text-white focus:border-[#00F0FF] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-zinc-300 mb-1">
                      Media / Banner Image URL (Optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://images.pexels.com/... or CDN banner URL"
                      value={adMediaUrl}
                      onChange={(e) => setAdMediaUrl(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#141419] px-3 py-2.5 text-xs text-white focus:border-[#00F0FF] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-5">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adIsActive}
                        onChange={(e) => setAdIsActive(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#00F0FF]"
                      />
                      <span className="text-xs font-bold text-white">
                        Enable immediately (Active)
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsAdFormOpen(false)}
                    className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-zinc-400 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAd}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#00F0FF] hover:bg-[#3bf4ff] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer shadow-lg shadow-[#00F0FF]/25 disabled:opacity-50"
                  >
                    {savingAd ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        <span>{editingAd ? "Update Ad Placement" : "Publish Ad Placement"}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ACTIVE AD PLACEMENTS LIST */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono font-bold uppercase text-zinc-400">
                Configured Ad Placements ({ads.length})
              </h3>
              <span className="text-[11px] text-zinc-500 font-mono">
                Toggle, edit, or remove individual placements below
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ads.map((ad) => {
                const ctr =
                  ad.impressions > 0
                    ? ((ad.clicks / ad.impressions) * 100).toFixed(1)
                    : "0.0";

                return (
                  <div
                    key={ad.id}
                    className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4 flex flex-col justify-between gap-3 hover:border-white/20 transition relative group"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-[#FF9000]/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FF9000]">
                            ZONE: {ad.zone}
                          </span>
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: ad.accentColor || "#FF9000" }}
                            title="Accent color"
                          />
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold flex items-center gap-1 ${
                            ad.isActive
                              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                              : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              ad.isActive ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"
                            }`}
                          />
                          {ad.isActive ? "ACTIVE (LIVE)" : "PAUSED (OFF)"}
                        </span>
                      </div>

                      {/* Sponsor & Headline */}
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#00F0FF]">
                          {ad.sponsorName}
                        </span>
                        <span className="rounded bg-white/5 px-1.5 py-0.2 font-mono text-[9px] text-zinc-400">
                          {ad.badgeText || "SPONSORED"}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-white mt-1 line-clamp-1">
                        {ad.headline}
                      </h4>
                      <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                        {ad.subtext}
                      </p>

                      {/* Destination URL */}
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-mono text-zinc-500 truncate">
                        <ExternalLink className="h-3 w-3 shrink-0 text-[#FF9000]" />
                        <span className="truncate">{ad.targetUrl}</span>
                      </div>
                    </div>

                    {/* Stats & Actions */}
                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <div className="flex items-center justify-between font-mono text-xs text-zinc-400">
                        <div className="flex items-center gap-3">
                          <span>{ad.impressions.toLocaleString()} Impr.</span>
                          <span>•</span>
                          <span className="text-emerald-400 font-bold">
                            {ad.clicks.toLocaleString()} Clicks
                          </span>
                        </div>
                        <span className="text-xs font-bold text-[#00F0FF]">
                          {ctr}% CTR
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        {/* 1-Click Single Ad On/Off Toggle Button */}
                        <button
                          onClick={() => onToggleAdZone(ad.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition cursor-pointer border ${
                            ad.isActive
                              ? "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30"
                              : "bg-emerald-500 hover:bg-emerald-400 text-[#0B0B0E] border-emerald-400 shadow-md shadow-emerald-500/20"
                          }`}
                          title={ad.isActive ? "Pause this ad placement in 1-click" : "Enable this ad placement in 1-click"}
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{ad.isActive ? "Pause Ad (1-Click)" : "Enable Ad (1-Click)"}</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          {/* Edit / Customize Ad */}
                          <button
                            onClick={() => handleOpenEditAd(ad)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-2.5 py-1.5 text-xs font-bold text-zinc-300 hover:text-white transition cursor-pointer"
                            title="Edit & Customize Ad"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          {/* Delete Ad */}
                          <button
                            onClick={() => handleDeleteAdClick(ad)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1.5 text-xs font-bold text-rose-400 hover:text-rose-300 transition cursor-pointer"
                            title="Delete Ad Placement"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
