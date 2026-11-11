import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getAdminFromRequest } from "@/lib/auth";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const category = (searchParams.get("category") || "").trim();
    const tag = (searchParams.get("tag") || "").trim().toLowerCase();
    const sort = searchParams.get("sort") || "trending";
    const quality = (searchParams.get("quality") || "").trim().toLowerCase();

    const allVideos = await db
      .select()
      .from(videos)
      .orderBy(desc(videos.createdAt));

    let filtered = allVideos.filter((v) => {
      if (category && category !== "All" && v.category !== category) {
        return false;
      }
      if (quality && quality !== "all") {
        if (!v.resolution.toLowerCase().includes(quality)) return false;
      }
      if (tag) {
        const normalizedTag = tag.replace(/^#/, "");
        const hasTag = (v.tags || []).some(
          (t) => t.toLowerCase() === normalizedTag
        );
        const hasHashtag = (v.hashtags || []).some(
          (h) => h.toLowerCase().replace(/^#/, "") === normalizedTag
        );
        if (!hasTag && !hasHashtag) return false;
      }
      if (q) {
        const cleanQ = q.replace(/^#/, "");
        const inTitle = v.title.toLowerCase().includes(cleanQ);
        const inSubtitle = v.subtitle.toLowerCase().includes(cleanQ);
        const inDesc = v.description.toLowerCase().includes(cleanQ);
        const inCategory = v.category.toLowerCase().includes(cleanQ);
        const inCreator = v.creatorName.toLowerCase().includes(cleanQ);
        const inTags = (v.tags || []).some((t) =>
          t.toLowerCase().includes(cleanQ)
        );
        const inHashtags = (v.hashtags || []).some((h) =>
          h.toLowerCase().includes(cleanQ)
        );
        return (
          inTitle ||
          inSubtitle ||
          inDesc ||
          inCategory ||
          inCreator ||
          inTags ||
          inHashtags
        );
      }
      return true;
    });

    if (sort === "views") {
      filtered = [...filtered].sort((a, b) => b.views - a.views);
    } else if (sort === "rating") {
      filtered = [...filtered].sort((a, b) => {
        const rateA = a.ratingCount > 0 ? a.ratingSum / a.ratingCount : 0;
        const rateB = b.ratingCount > 0 ? b.ratingSum / b.ratingCount : 0;
        return rateB - rateA;
      });
    } else if (sort === "newest") {
      filtered = [...filtered].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else {
      // trending: featured first, then trending + views
      filtered = [...filtered].sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        if (a.isTrending !== b.isTrending) return a.isTrending ? -1 : 1;
        return b.views - a.views;
      });
    }

    return NextResponse.json({ videos: filtered });
  } catch (error) {
    console.error("GET /api/videos error:", error);
    return NextResponse.json(
      { error: "Failed to load videos" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureSeeded();

    const admin = getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized. Admin privileges required." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const title = (body.title || "Untitled Music Stream").trim();
    const subtitle = (
      body.subtitle || "Official Music Stream via Vortex Music Studio"
    ).trim();
    const videoUrl = (body.videoUrl || "").trim();

    if (!videoUrl) {
      return NextResponse.json(
        { error: "A valid public video URL is required" },
        { status: 400 }
      );
    }

    const baseSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = `${baseSlug || "stream"}-${Date.now().toString().slice(-5)}`;

    const thumbnailUrl =
      body.thumbnailUrl?.trim() ||
      "https://images.pexels.com/photos/28122495/pexels-photo-28122495.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200";

    const previewFrames: string[] =
      Array.isArray(body.previewFrames) && body.previewFrames.length > 0
        ? body.previewFrames
        : [
            thumbnailUrl,
            "https://images.pexels.com/photos/18545010/pexels-photo-18545010.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
            "https://images.pexels.com/photos/8108316/pexels-photo-8108316.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
            "https://images.pexels.com/photos/29739088/pexels-photo-29739088.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          ];

    const rawTags: string[] = Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === "string"
        ? body.tags
            .split(",")
            .map((t: string) => t.trim())
            .filter(Boolean)
        : ["4K Stream", "Direct Link", "Featured"];

    const rawHashtags: string[] = Array.isArray(body.hashtags)
      ? body.hashtags
      : typeof body.hashtags === "string"
        ? body.hashtags
            .split(/[\s,]+/)
            .map((h: string) => h.trim())
            .filter(Boolean)
            .map((h: string) => (h.startsWith("#") ? h : `#${h}`))
        : rawTags.map((t) => `#${t.toLowerCase().replace(/[^a-z0-9]/g, "")}`);

    const description =
      (body.description || "").trim() ||
      `${title} — ${subtitle}. High-fidelity music video streaming on VortexPlay Music.`;

    const category = body.category || "Pop & Hits";
    const duration = body.duration || "03:45";
    const resolution = body.resolution || "4K 60FPS";
    const creatorName = body.creatorName || "Vortex Music Studio";

    const subtitlesData = [
      {
        start: 0,
        end: 6,
        text: `[Now Playing: ${title} — ${resolution} Stream]`,
      },
      {
        start: 6,
        end: 15,
        text: subtitle,
      },
      {
        start: 15,
        end: 30,
        text: "Published via VortexPlay Zero-Upload Link Engine with full adaptive playback controls.",
      },
    ];

    const seoMeta = {
      metaTitle: `${title} (${resolution}) | VortexPlay Cinema`,
      metaDescription: description.slice(0, 160),
      keywords: [...rawTags, category, resolution],
      canonicalUrl: `https://vortexplay.io/watch/${slug}`,
      schemaType: "VideoObject",
    };

    const [created] = await db
      .insert(videos)
      .values({
        title,
        subtitle,
        slug,
        description,
        videoUrl,
        thumbnailUrl,
        previewFrames,
        duration,
        resolution,
        category,
        tags: rawTags,
        hashtags: rawHashtags,
        views: 1,
        likes: 1,
        dislikes: 0,
        ratingSum: 5,
        ratingCount: 1,
        creatorName,
        creatorVerified: true,
        subtitlesData,
        seoMeta,
        isFeatured: Boolean(body.isFeatured ?? true),
        isTrending: true,
      })
      .returning();

    return NextResponse.json({ video: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/videos error:", error);
    return NextResponse.json(
      { error: "Failed to publish video" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized. Admin privileges required." },
        { status: 401 }
      );
    }

    await ensureSeeded();
    const body = await request.json();
    const { videoIds, deleteAll } = body;

    if (deleteAll) {
      await db.delete(videos);
      return NextResponse.json({ success: true, message: "All videos deleted" });
    }

    if (Array.isArray(videoIds) && videoIds.length > 0) {
      const { inArray } = await import("drizzle-orm");
      await db.delete(videos).where(inArray(videos.id, videoIds));
      return NextResponse.json({
        success: true,
        message: `${videoIds.length} videos deleted`,
      });
    }

    return NextResponse.json(
      { error: "Provide videoIds array or deleteAll flag" },
      { status: 400 }
    );
  } catch (error) {
    console.error("DELETE /api/videos error:", error);
    return NextResponse.json(
      { error: "Failed to delete videos" },
      { status: 500 }
    );
  }
}
