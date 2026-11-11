import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { comments } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

const AVATAR_COLORS = ["#FF9000", "#00F0FF", "#10B981", "#F59E0B", "#EC4899"];

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const videoId = Number(id);
    const body = await request.json();

    const content = (body.content || "").trim();
    if (!content) {
      return NextResponse.json(
        { error: "Comment content cannot be empty" },
        { status: 400 }
      );
    }

    const username = (body.username || "CinemaViewer").trim();
    const rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
    const timestampMarker = body.timestampMarker
      ? String(body.timestampMarker).trim()
      : null;
    const avatarColor =
      body.avatarColor ||
      AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const [created] = await db
      .insert(comments)
      .values({
        videoId,
        userId: body.userId ? Number(body.userId) : null,
        username,
        avatarColor,
        content,
        rating,
        likes: 1,
        timestampMarker,
      })
      .returning();

    return NextResponse.json({ comment: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/videos/[id]/comments error:", error);
    return NextResponse.json(
      { error: "Failed to post comment" },
      { status: 500 }
    );
  }
}
