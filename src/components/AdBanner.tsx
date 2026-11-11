"use client";

import React, { useState } from "react";
import type { AdCampaign } from "@/db/schema";
import { ExternalLink, Sparkles, X, ShieldCheck, Zap } from "lucide-react";

interface AdBannerProps {
  ad?: AdCampaign;
  variant: "leaderboard" | "in_feed" | "under_player" | "sidebar";
  onAdClick?: (adId: number) => void;
}

export function AdBanner({ ad, variant, onAdClick }: AdBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const [clickedToast, setClickedToast] = useState(false);

  if (!ad || !ad.isActive || dismissed) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onAdClick) onAdClick(ad.id);
    setClickedToast(true);
    setTimeout(() => setClickedToast(false), 3000);
  };

  if (variant === "leaderboard") {
    return (
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-gradient-to-r from-[#141419] via-[#1B1B24] to-[#141419] p-3 sm:px-5 sm:py-3.5 shadow-lg">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {ad.mediaUrl && (
              <div className="relative hidden md:block h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-white/10">
                <img
                  src={ad.mediaUrl}
                  alt={ad.sponsorName}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 rounded bg-[#FF9000]/15 border border-[#FF9000]/40 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF9000]">
                  <Sparkles className="h-2.5 w-2.5" />
                  {ad.badgeText}
                </span>
                <span className="font-mono text-xs font-bold tracking-wide text-[#00F0FF]">
                  {ad.sponsorName}
                </span>
                <span className="hidden lg:inline-block text-[11px] text-zinc-500 font-mono">
                  • Verified Partner Placement
                </span>
              </div>
              <h4 className="text-sm sm:text-base font-bold text-white truncate">
                {ad.headline}
              </h4>
              <p className="text-xs text-zinc-400 line-clamp-1">{ad.subtext}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <button
              onClick={handleClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF9000] hover:bg-[#ff9f1a] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition shadow-md shadow-[#FF9000]/20 cursor-pointer"
            >
              <span>{clickedToast ? "Partner Offer Unlocked ✓" : ad.ctaText}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setDismissed(true)}
              title="Dismiss Sponsor Banner"
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-zinc-300 transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "in_feed") {
    return (
      <div className="group relative flex flex-col overflow-hidden rounded-xl border border-[#00F0FF]/30 bg-[#141419] shadow-lg transition hover:border-[#00F0FF]/60">
        <div className="relative aspect-video w-full overflow-hidden bg-[#0B0B0E]">
          {ad.mediaUrl ? (
            <img
              src={ad.mediaUrl}
              alt={ad.sponsorName}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105 opacity-85"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#141419] to-[#1E1E26]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-transparent to-black/40" />

          <div className="absolute top-2 left-2 flex items-center gap-1.5">
            <span className="rounded bg-[#00F0FF] px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#0B0B0E]">
              {ad.badgeText}
            </span>
          </div>

          <div className="absolute bottom-2 right-2 rounded bg-black/85 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#00F0FF] border border-[#00F0FF]/30">
            PARTNER
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#00F0FF] flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                {ad.sponsorName}
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                {(ad.impressions / 1000).toFixed(1)}K views
              </span>
            </div>
            <h3 className="text-sm font-bold text-white line-clamp-2 group-hover:text-[#00F0FF] transition">
              {ad.headline}
            </h3>
            <p className="mt-1 text-xs text-zinc-400 line-clamp-2">
              {ad.subtext}
            </p>
          </div>

          <button
            onClick={handleClick}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#00F0FF]/15 hover:bg-[#00F0FF] border border-[#00F0FF]/40 py-2 text-xs font-extrabold uppercase tracking-wider text-[#00F0FF] hover:text-[#0B0B0E] transition cursor-pointer"
          >
            <span>{clickedToast ? "Offer Activated ✓" : ad.ctaText}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (variant === "under_player") {
    return (
      <div className="relative overflow-hidden rounded-xl border border-[#FF9000]/30 bg-gradient-to-r from-[#141419] via-[#1E1A14] to-[#141419] p-3 sm:px-4 sm:py-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FF9000]/15 border border-[#FF9000]/40 text-[#FF9000]">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#FF9000] px-1.5 py-0.5 font-mono text-[10px] font-black uppercase text-[#0B0B0E]">
                  {ad.badgeText}
                </span>
                <span className="font-mono text-xs font-bold text-[#FF9000]">
                  {ad.sponsorName}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
                {ad.headline}
              </p>
              <p className="text-[11px] text-zinc-400">{ad.subtext}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <button
              onClick={handleClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF9000] hover:bg-[#ffa329] px-3 py-1.5 text-xs font-extrabold uppercase text-[#0B0B0E] transition cursor-pointer"
            >
              <span>{clickedToast ? "Claimed ✓" : ad.ctaText}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setDismissed(true)}
              className="rounded p-1 text-zinc-500 hover:text-zinc-300 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // sidebar_box (300x250 style)
  return (
    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#141419] p-3.5 shadow-lg">
      <div className="flex items-center justify-between mb-2">
        <span className="rounded bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-400">
          {ad.badgeText}
        </span>
        <button
          onClick={() => setDismissed(true)}
          className="text-zinc-500 hover:text-zinc-300 text-xs cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {ad.mediaUrl && (
        <div className="relative h-32 w-full overflow-hidden rounded-lg mb-2.5 border border-white/10">
          <img
            src={ad.mediaUrl}
            alt={ad.sponsorName}
            className="h-full w-full object-cover"
          />
          <div className="absolute bottom-1.5 left-2 rounded bg-black/80 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
            {ad.sponsorName}
          </div>
        </div>
      )}
      <h4 className="text-sm font-bold text-white leading-snug">
        {ad.headline}
      </h4>
      <p className="mt-1 text-xs text-zinc-400 line-clamp-2">{ad.subtext}</p>
      <button
        onClick={handleClick}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer"
      >
        <span>{clickedToast ? "Opened Partner Link ✓" : ad.ctaText}</span>
        <ExternalLink className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
