import React from "react";
import { db } from "@/db";
import { videos, blogPosts, adCampaigns } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { desc } from "drizzle-orm";
import { StreamingPortal } from "@/components/StreamingPortal";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded();

  const [allVideos, allBlogs, allAds] = await Promise.all([
    db.select().from(videos).orderBy(desc(videos.createdAt)),
    db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt)),
    db.select().from(adCampaigns),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "VortexPlay 4K Video Streaming Catalog",
    itemListElement: allVideos.slice(0, 6).map((v, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "VideoObject",
        name: v.title,
        description: v.description,
        thumbnailUrl: [v.thumbnailUrl],
        contentUrl: v.videoUrl,
        duration: v.duration,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StreamingPortal
        initialVideos={allVideos}
        initialBlogs={allBlogs}
        initialAds={allAds}
      />
    </>
  );
}
