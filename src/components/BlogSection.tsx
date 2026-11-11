"use client";

import React, { useState } from "react";
import type { BlogPost, AdCampaign } from "@/db/schema";
import { AdBanner } from "./AdBanner";
import {
  FileText,
  Clock,
  Eye,
  Tag,
  ArrowLeft,
  Sparkles,
  PlusCircle,
} from "lucide-react";

interface BlogSectionProps {
  blogs: BlogPost[];
  ads: AdCampaign[];
  onOpenAdminBlogPublisher: () => void;
  onAdClick: (adId: number) => void;
}

const BLOG_CATEGORIES = [
  "All",
  "Platform Updates",
  "Creator Spotlight",
  "Codec & 4K Tech",
  "Category Guides",
];

export function BlogSection({
  blogs,
  ads,
  onOpenAdminBlogPublisher,
  onAdClick,
}: BlogSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activePost, setActivePost] = useState<BlogPost | null>(null);

  const filteredBlogs =
    selectedCategory === "All"
      ? blogs
      : blogs.filter((b) => b.category === selectedCategory);

  const leaderboardAd = ads.find((a) => a.zone === "leaderboard_top");

  if (activePost) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-16">
        <button
          onClick={() => setActivePost(null)}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141419] hover:border-[#FF9000] px-3.5 py-2 text-xs font-bold text-zinc-200 transition cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-[#FF9000]" />
          <span>Back to All Blog Updates</span>
        </button>

        <article className="overflow-hidden rounded-2xl border border-white/10 bg-[#141419] shadow-2xl">
          <div className="relative h-56 sm:h-80 w-full overflow-hidden bg-[#0B0B0E]">
            <img
              src={activePost.coverImage}
              alt={activePost.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141419] via-black/40 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 space-y-2">
              <span className="rounded bg-[#FF9000] px-2.5 py-1 font-mono text-xs font-extrabold uppercase text-[#0B0B0E]">
                {activePost.category}
              </span>
              <h1 className="text-xl sm:text-3xl font-extrabold text-white leading-tight">
                {activePost.title}
              </h1>
            </div>
          </div>

          <div className="p-5 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10 font-mono text-xs text-zinc-400">
              <div>
                By <span className="text-white font-bold">{activePost.authorName}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#00F0FF]" />
                  {activePost.readTime}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5 text-[#FF9000]" />
                  {activePost.views} reads
                </span>
              </div>
            </div>

            <p className="text-sm sm:text-base font-semibold text-[#00F0FF] leading-relaxed">
              {activePost.excerpt}
            </p>

            <div className="space-y-4 text-sm sm:text-base text-zinc-300 leading-relaxed whitespace-pre-line">
              {activePost.content}
            </div>

            {activePost.tags && activePost.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-white/10">
                <Tag className="h-4 w-4 text-[#FF9000]" />
                {activePost.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-1 font-mono text-xs text-zinc-300"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Top Ad Placement */}
      <AdBanner
        ad={leaderboardAd}
        variant="leaderboard"
        onAdClick={onAdClick}
      />

      {/* Blog Header & Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#141419] p-4 sm:p-6">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-[#00F0FF] mb-1">
            <Sparkles className="h-3.5 w-3.5" />
            <span>VortexPlay Editorial & Release Notes</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">
            Latest Platform Updates, 4K Tech & Category Guides
          </h1>
        </div>

        <button
          onClick={onOpenAdminBlogPublisher}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF9000] hover:bg-[#ffa424] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer self-start sm:self-center shrink-0"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Publish Blog in Admin</span>
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {BLOG_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
              selectedCategory === cat
                ? "bg-[#FF9000] text-[#0B0B0E]"
                : "border border-white/10 bg-[#141419] text-zinc-300 hover:border-[#FF9000]/50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Blog Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {filteredBlogs.map((post) => (
          <div
            key={post.id}
            onClick={() => setActivePost(post)}
            className="group cursor-pointer flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141419] hover:border-[#FF9000]/60 transition shadow-lg"
          >
            <div className="relative h-48 w-full overflow-hidden bg-[#0B0B0E]">
              <img
                src={post.coverImage}
                alt={post.title}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="absolute top-3 left-3 rounded bg-black/85 border border-[#FF9000]/40 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FF9000]">
                {post.category}
              </div>
              <div className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                {post.readTime}
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
              <div>
                <h3 className="text-base font-extrabold text-white group-hover:text-[#FF9000] transition line-clamp-2">
                  {post.title}
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-zinc-400 line-clamp-3">
                  {post.excerpt}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="font-mono text-zinc-400">
                  By {post.authorName}
                </span>
                <span className="font-bold text-[#00F0FF] group-hover:underline">
                  Read Full Update →
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
