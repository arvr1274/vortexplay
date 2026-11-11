import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { eq } from "drizzle-orm";

function sanitizeFilename(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function extractYouTubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i);
  return match ? match[1] : null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const videoIdStr = searchParams.get("videoId");
    const rawUrl = searchParams.get("url");

    let targetVideoUrl = rawUrl;
    let trackTitle = "Audio Track";
    let creatorName = "Vortex Music";

    if (videoIdStr) {
      const vidId = parseInt(videoIdStr, 10);
      if (!Number.isNaN(vidId)) {
        const found = await db.select().from(videos).where(eq(videos.id, vidId)).limit(1);
        if (found.length > 0) {
          targetVideoUrl = found[0].videoUrl;
          trackTitle = found[0].title;
          creatorName = found[0].creatorName || "Vortex Music";
        }
      }
    }

    if (!targetVideoUrl) {
      return NextResponse.json({ error: "Missing videoId or url parameter" }, { status: 400 });
    }

    const cleanTitle = sanitizeFilename(`${trackTitle} - ${creatorName}`);
    const ytId = extractYouTubeId(targetVideoUrl);

    // If it's a YouTube track, redirect to high-speed audio stream extraction gateway
    if (ytId) {
      // High-speed direct MP3/M4A audio stream gateway
      const streamGateway = `https://loader.to/api/button/?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${ytId}`
      )}&f=mp3`;
      return NextResponse.redirect(streamGateway, 307);
    }

    // Direct audio/video URL
    const directRes = await fetch(targetVideoUrl);
    if (!directRes.ok || !directRes.body) {
      return NextResponse.json({ error: "Failed to fetch audio file" }, { status: 502 });
    }

    return new Response(directRes.body, {
      headers: {
        "Content-Type": directRes.headers.get("content-type") || "audio/mpeg",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(cleanTitle)}.mp3"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (error: any) {
    console.error("Audio download error:", error);
    return NextResponse.json(
      { error: "Audio processing failed", details: error?.message || String(error) },
      { status: 500 }
    );
  }
}
