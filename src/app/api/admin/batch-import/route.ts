import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getAdminFromRequest } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

interface BatchItemInput {
  url: string;
  title?: string;
  channel?: string;
  duration?: string;
  views?: string;
  published?: string;
  thumbnail?: string;
  keyword?: string;
  category?: string;
}

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtube.com")) {
      return parsed.searchParams.get("v");
    }
    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.replace(/^\//, "");
    }
  } catch {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/))([\w-]{11})/);
    return match ? match[1] : null;
  }
  return null;
}

function parseViewsCount(rawViews?: string): number {
  if (!rawViews) return 1;
  const num = parseInt(rawViews.replace(/[^0-9]/g, ""), 10);
  return isNaN(num) || num < 1 ? 1 : num;
}

export async function POST(request: NextRequest) {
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
    const items: BatchItemInput[] = Array.isArray(body.items) ? body.items : [];

    if (items.length === 0) {
      return NextResponse.json(
        { error: "No items provided for batch import" },
        { status: 400 }
      );
    }

    const defaultCategory = body.defaultCategory || "Pop & Hits";
    const results = [];
    let successCount = 0;
    let failedCount = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const rawUrl = (item.url || "").trim();

      if (!rawUrl) {
        results.push({ index: i, success: false, error: "Missing URL" });
        failedCount++;
        continue;
      }

      try {
        const ytId = extractYouTubeId(rawUrl);
        let title = (item.title || "").trim();
        let creatorName = (item.channel || "").trim();
        let thumbnailUrl = (item.thumbnail || "").trim();
        let duration = (item.duration || "").trim() || "03:45";
        const keyword = (item.keyword || "").trim();
        const viewsCount = parseViewsCount(item.views);

        // Fetch oEmbed details if title or creatorName is missing
        if (ytId && (!title || !creatorName)) {
          try {
            const oembedRes = await fetch(
              `https://www.youtube.com/oembed?url=${encodeURIComponent(
                `https://www.youtube.com/watch?v=${ytId}`
              )}&format=json`,
              { signal: AbortSignal.timeout(3000) }
            );
            if (oembedRes.ok) {
              const oData = await oembedRes.json();
              if (!title && oData.title) title = oData.title;
              if (!creatorName && oData.author_name) creatorName = oData.author_name;
            }
          } catch {
            // fallback
          }
        }

        if (!title) {
          title = ytId ? `Official Music Video (${ytId})` : "Song Stream";
        }
        if (!creatorName) {
          creatorName = keyword || "Vortex Music Artist";
        }
        if (!thumbnailUrl && ytId) {
          thumbnailUrl = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
        }
        if (!thumbnailUrl) {
          thumbnailUrl =
            "https://images.pexels.com/photos/14044350/pexels-photo-14044350.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200";
        }

        const subtitle = `Official Music Video • ${creatorName}`;
        const description = `${title} by ${creatorName}. Streamed in 4K lossless audio master on VortexPlay Music.`;

        const baseSlug = title
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, "")
          .trim()
          .replace(/\s+/g, "-")
          .slice(0, 50);
        const uniqueSuffix = (ytId || Math.random().toString(36).substring(2, 8)).toLowerCase();
        const randId = Math.random().toString(36).substring(2, 6);
        const slug = `${baseSlug || "video"}-${uniqueSuffix}-${randId}`;

        const tags = [
          "Music Video",
          creatorName,
          keyword || "Punjabi",
          "4K Audio",
          "Official Song",
        ].filter(Boolean);

        const hashtags = [
          "#musicvideo",
          "#vortexplay",
          keyword ? `#${keyword.toLowerCase().replace(/[^a-z0-9]/g, "")}` : "#songs",
          `#${creatorName.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
        ].filter(Boolean);

        const previewFrames = ytId
          ? [
              thumbnailUrl,
              `https://i.ytimg.com/vi/${ytId}/1.jpg`,
              `https://i.ytimg.com/vi/${ytId}/2.jpg`,
              `https://i.ytimg.com/vi/${ytId}/3.jpg`,
            ]
          : [thumbnailUrl];

        const subtitlesData = [
          { start: 0, end: 5, text: `[Now Playing: ${title}]` },
          { start: 5, end: 15, text: subtitle },
          { start: 15, end: 30, text: "High fidelity lossless streaming with dynamic waveforms on VortexPlay Music." },
        ];

        const category = item.category || defaultCategory;

        const seoMeta = {
          metaTitle: `${title} | VortexPlay Music`,
          metaDescription: description.slice(0, 160),
          keywords: [...tags, category],
          canonicalUrl: `https://vortexplay.io/watch/${slug}`,
          schemaType: "MusicVideoObject",
        };

        // Check if video with this URL already exists to update instead of fail/duplicate
        const existing = await db
          .select()
          .from(videos)
          .where(eq(videos.videoUrl, rawUrl))
          .limit(1);

        if (existing.length > 0) {
          const [updated] = await db
            .update(videos)
            .set({
              title,
              subtitle,
              description,
              creatorName,
              duration,
              category,
              views: viewsCount > 1 ? viewsCount : existing[0].views,
              thumbnailUrl,
              previewFrames,
              tags,
              hashtags,
              subtitlesData,
              seoMeta,
            })
            .where(eq(videos.id, existing[0].id))
            .returning();

          results.push({ index: i, success: true, video: updated, action: "updated" });
          successCount++;
          continue;
        }

        const [created] = await db
          .insert(videos)
          .values({
            title,
            subtitle,
            slug,
            description,
            videoUrl: rawUrl,
            thumbnailUrl,
            previewFrames,
            duration,
            resolution: "4K 60FPS",
            category,
            tags,
            hashtags,
            views: viewsCount,
            likes: Math.max(1, Math.floor(viewsCount * 0.04)),
            dislikes: 0,
            ratingSum: 5,
            ratingCount: 1,
            creatorName,
            creatorVerified: true,
            subtitlesData,
            seoMeta,
            isFeatured: true,
            isTrending: true,
          })
          .returning();

        results.push({ index: i, success: true, video: created, action: "created" });
        successCount++;
      } catch (err: any) {
        console.error(`Error importing item ${i}:`, err);
        results.push({ index: i, success: false, error: err.message || "Failed to insert" });
        failedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      total: items.length,
      successCount,
      failedCount,
      results,
    });
  } catch (error: any) {
    console.error("POST /api/admin/batch-import error:", error);
    return NextResponse.json(
      { error: "Batch import operation failed" },
      { status: 500 }
    );
  }
}

