"use client";

import React, { useState } from "react";
import type { Video } from "@/db/schema";
import { MusicWaveVisualizer } from "./MusicWaveVisualizer";
import {
  ListMusic,
  Play,
  Trash2,
  X,
  Sparkles,
  BookmarkPlus,
  ArrowUp,
  ArrowDown,
  Volume2,
} from "lucide-react";

interface LiveQueueDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  queue: Video[];
  activeVideo: Video | null;
  isPlaying: boolean;
  onPlayQueueItem: (video: Video, index: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearQueue: () => void;
  onSaveQueueAsPlaylist: (name: string) => void;
  onMoveQueueItem: (fromIndex: number, toIndex: number) => void;
}

export function LiveQueueDrawer({
  isOpen,
  onClose,
  queue,
  activeVideo,
  isPlaying,
  onPlayQueueItem,
  onRemoveFromQueue,
  onClearQueue,
  onSaveQueueAsPlaylist,
  onMoveQueueItem,
}: LiveQueueDrawerProps) {
  const [saveAsName, setSaveAsName] = useState("");
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = saveAsName.trim();
    if (!trimmed) return;
    onSaveQueueAsPlaylist(trimmed);
    setSaveAsName("");
    setShowSaveInput(false);
    setFeedback(`Saved queue as "${trimmed}"! ✓`);
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div
        className="absolute inset-y-0 right-0 max-w-full flex pl-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-screen max-w-md bg-[#0E0E14] border-l border-white/15 p-4 sm:p-6 shadow-2xl flex flex-col justify-between overflow-y-auto">
          {/* Header */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF9000]/20 text-[#FF9000]">
                  <ListMusic className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Live Playback Queue
                  </h3>
                  <p className="text-[11px] text-zinc-400 font-mono">
                    {queue.length} {queue.length === 1 ? "song" : "songs"} queued in live session
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Feedback notification */}
            {feedback && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-2.5 text-xs font-bold text-emerald-400">
                {feedback}
              </div>
            )}

            {/* NOW PLAYING CARD */}
            {activeVideo && (
              <div className="rounded-xl border border-[#FF9000]/40 bg-gradient-to-r from-[#1A150E] via-[#141419] to-[#1A150E] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-[10px] font-extrabold uppercase text-[#FF9000]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF9000] animate-pulse" />
                    Now Playing
                  </span>
                  <MusicWaveVisualizer
                    isPlaying={isPlaying}
                    barCount={10}
                    variant="mini"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <img
                    src={activeVideo.thumbnailUrl}
                    alt={activeVideo.title}
                    className="h-12 w-16 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-bold text-white truncate">
                      {activeVideo.title}
                    </h4>
                    <p className="text-[11px] text-zinc-400 font-mono truncate">
                      {activeVideo.creatorName} • {activeVideo.duration}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* QUEUE ACTIONS: Save as Playlist & Clear */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-400">
                Up Next ({queue.length})
              </span>

              <div className="flex items-center gap-1.5">
                {queue.length > 0 && (
                  <>
                    <button
                      onClick={() => setShowSaveInput((prev) => !prev)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-[11px] font-bold text-zinc-300 hover:text-white cursor-pointer"
                      title="Save this live session queue as a permanent playlist"
                    >
                      <BookmarkPlus className="h-3 w-3 text-[#00F0FF]" />
                      <span>Save as Playlist</span>
                    </button>

                    <button
                      onClick={() => {
                        if (window.confirm("Clear all songs from the live queue?")) {
                          onClearQueue();
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-300 cursor-pointer"
                      title="Clear queue"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Save Queue as Playlist Input Drawer */}
            {showSaveInput && (
              <form onSubmit={handleSaveSubmit} className="rounded-xl border border-[#00F0FF]/30 bg-[#0B0B0E] p-3 space-y-2">
                <label className="block text-[11px] font-mono text-zinc-300 font-bold">
                  Name for New Playlist:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="e.g. My Live Session Queue"
                    value={saveAsName}
                    onChange={(e) => setSaveAsName(e.target.value)}
                    className="flex-1 rounded-lg border border-white/15 bg-[#141419] px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-[#00F0FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#00F0FF] text-[#0B0B0E] px-3 py-1.5 text-xs font-bold cursor-pointer hover:bg-[#3bf4ff]"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {/* QUEUE ITEMS LIST */}
            <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
              {queue.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 p-8 text-center space-y-2">
                  <ListMusic className="h-8 w-8 text-zinc-600 mx-auto" />
                  <p className="text-xs text-zinc-400 font-medium">
                    Your live queue is empty.
                  </p>
                  <p className="text-[11px] text-zinc-600">
                    Click "+ Queue" on any song card to queue tracks for non-stop playback.
                  </p>
                </div>
              ) : (
                queue.map((item, idx) => {
                  const isCurrent = activeVideo?.id === item.id;

                  return (
                    <div
                      key={`${item.id}-${idx}`}
                      className={`flex items-center justify-between rounded-xl border p-2.5 transition group ${
                        isCurrent
                          ? "bg-[#FF9000]/15 border-[#FF9000]/40"
                          : "bg-[#0B0B0E] border-white/10 hover:border-white/20"
                      }`}
                    >
                      <div
                        onClick={() => onPlayQueueItem(item, idx)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer pr-2"
                      >
                        <span className="font-mono text-xs font-bold text-zinc-500 w-5 shrink-0 text-center">
                          {idx + 1}
                        </span>

                        <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-black border border-white/10">
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                            <Play className="h-3 w-3 fill-white text-white ml-0.5" />
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <h5
                            className={`text-xs font-bold truncate ${
                              isCurrent ? "text-[#FF9000]" : "text-white"
                            }`}
                          >
                            {item.title}
                          </h5>
                          <p className="text-[10px] text-zinc-400 font-mono truncate">
                            {item.creatorName} • {item.duration}
                          </p>
                        </div>
                      </div>

                      {/* Reorder and Delete Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        {idx > 0 && (
                          <button
                            onClick={() => onMoveQueueItem(idx, idx - 1)}
                            className="p-1 rounded text-zinc-500 hover:text-white hover:bg-white/10 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                        )}
                        {idx < queue.length - 1 && (
                          <button
                            onClick={() => onMoveQueueItem(idx, idx + 1)}
                            className="p-1 rounded text-zinc-500 hover:text-white hover:bg-white/10 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          onClick={() => onRemoveFromQueue(idx)}
                          className="p-1 rounded text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                          title="Remove from queue"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Footer note */}
          <div className="pt-4 border-t border-white/10 text-center">
            <span className="font-mono text-[10px] text-zinc-500">
              Session Queue automatically saves to local browser storage • Won't vanish on refresh
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

