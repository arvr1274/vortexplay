import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { videos, comments } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getAdminFromRequest } from "@/lib/auth";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const videoId = Number(id);
    if (Number.isNaN(videoId)) {
      return NextResponse.json({ error: "Invalid video ID" }, { status: 400 });
    }

    const [video] = await db
      .select()
      .from(videos)
      .where(eq(videos.id, videoId));

    if (!video) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    const videoComments = await db
      .select()
      .from(comments)
      .where(eq(comments.videoId, videoId))
      .orderBy(desc(comments.createdAt));

    const allVideos = await db.select().from(videos);
    const recommendations = allVideos
      .filter((v) => v.id !== videoId)
      .map((candidate) => {
        let score = 0;
        if (candidate.category === video.category) score += 10;
        const candidateTags = new Set(
          (candidate.tags || []).map((t) => t.toLowerCase())
        );
        for (const t of video.tags || []) {
          if (candidateTags.has(t.toLowerCase())) score += 4;
        }
        const candidateHash = new Set(
          (candidate.hashtags || []).map((h) => h.toLowerCase())
        );
        for (const h of video.hashtags || []) {
          if (candidateHash.has(h.toLowerCase())) score += 3;
        }
        if (candidate.isTrending) score += 2;
        return { candidate, score };
      })
      .sort((a, b) => b.score - a.score || b.candidate.views - a.candidate.views)
      .map((item) => item.candidate);

    return NextResponse.json({
      video,
      comments: videoComments,
      recommendations,
    });
  } catch (error) {
    console.error("GET /api/videos/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch video details" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const videoId = Number(id);
    const body = await request.json();
    const action = body.action;

    if (action === "like") {
      const [updated] = await db
        .update(videos)
        .set({ likes: sql`${videos.likes} + 1` })
        .where(eq(videos.id, videoId))
        .returning();
      return NextResponse.json({ video: updated });
    }

    if (action === "dislike") {
      const [updated] = await db
        .update(videos)
        .set({ dislikes: sql`${videos.dislikes} + 1` })
        .where(eq(videos.id, videoId))
        .returning();
      return NextResponse.json({ video: updated });
    }

    if (action === "view") {
      const [updated] = await db
        .update(videos)
        .set({ views: sql`${videos.views} + 1` })
        .where(eq(videos.id, videoId))
        .returning();
      return NextResponse.json({ video: updated });
    }

    if (action === "rate") {
      const stars = Math.min(5, Math.max(1, Number(body.rating) || 5));
      const [updated] = await db
        .update(videos)
        .set({
          ratingSum: sql`${videos.ratingSum} + ${stars}`,
          ratingCount: sql`${videos.ratingCount} + 1`,
        })
        .where(eq(videos.id, videoId))
        .returning();
      return NextResponse.json({ video: updated });
    }

    if (action === "toggleFeatured") {
      const admin = getAdminFromRequest(request);
      if (!admin) {
        return NextResponse.json(
          { error: "Unauthorized. Admin privileges required." },
          { status: 401 }
        );
      }

      const [current] = await db
        .select()
        .from(videos)
        .where(eq(videos.id, videoId));
      if (!current) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      const [updated] = await db
        .update(videos)
        .set({ isFeatured: !current.isFeatured })
        .where(eq(videos.id, videoId))
        .returning();
      return NextResponse.json({ video: updated });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/videos/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update video" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();

    const admin = getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized. Admin privileges required." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const videoId = Number(id);
    await db.delete(comments).where(eq(comments.videoId, videoId));
    await db.delete(videos).where(eq(videos.id, videoId));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/videos/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete video" },
      { status: 500 }
    );
  }
}
