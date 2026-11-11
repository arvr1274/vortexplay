import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { eq } from "drizzle-orm";
import { Ytdl } from "@distube/ytdl-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Initialize Ytdl instance
const ytdl = new Ytdl();

function sanitizeFilename(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function isYouTubeUrl(url: string): boolean {
  return /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)/i.test(url);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const videoIdStr = searchParams.get("videoId");
    const rawUrl = searchParams.get("url");
    const requestedFormat = searchParams.get("format") || "m4a"; // "m4a" or "best"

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
    const asciiFilename = cleanTitle.replace(/[^\x20-\x7E]/g, "_");
    const encodedFilename = encodeURIComponent(cleanTitle);

    // If it's a YouTube track
    if (isYouTubeUrl(targetVideoUrl)) {
      const info = await ytdl.getInfo(targetVideoUrl);
      const audioFormats = info.formats.filter((f) => f.hasAudio && !f.hasVideo);

      if (audioFormats.length === 0) {
        return NextResponse.json({ error: "No audio stream available for this video" }, { status: 404 });
      }

      // Sort by audio bitrate descending
      audioFormats.sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0));

      let chosenFormat = audioFormats[0];
      let extension = chosenFormat.container === "mp4" ? "m4a" : chosenFormat.container || "m4a";

      if (requestedFormat === "m4a") {
        const mp4Format = audioFormats.find((f) => f.container === "mp4");
        if (mp4Format) {
          chosenFormat = mp4Format;
          extension = "m4a";
        }
      }

      const contentType = extension === "m4a" ? "audio/mp4" : `audio/${extension}`;

      // Create download stream using chosen format
      const nodeStream = ytdl.download(targetVideoUrl, {
        format: chosenFormat,
      });

      const webStream = new ReadableStream({
        start(controller) {
          nodeStream.on("data", (chunk: Buffer) => controller.enqueue(chunk));
          nodeStream.on("end", () => controller.close());
          nodeStream.on("error", (err: Error) => controller.error(err));
        },
        cancel() {
          nodeStream.destroy();
        },
      });

      return new Response(webStream, {
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": `attachment; filename="${asciiFilename}.${extension}"; filename*=UTF-8''${encodedFilename}.${extension}`,
          "Cache-Control": "no-cache",
          ...(chosenFormat.contentLength
            ? { "Content-Length": String(chosenFormat.contentLength) }
            : {}),
        },
      });
    }

    // Direct audio/video URL (e.g. self-hosted MP4/MP3)
    const directRes = await fetch(targetVideoUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });

    if (!directRes.ok || !directRes.body) {
      return NextResponse.json({ error: "Failed to fetch media file" }, { status: 502 });
    }

    return new Response(directRes.body, {
      headers: {
        "Content-Type": directRes.headers.get("content-type") || "audio/mpeg",
        "Content-Disposition": `attachment; filename="${asciiFilename}.mp3"; filename*=UTF-8''${encodedFilename}.mp3`,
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
