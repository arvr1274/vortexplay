"use client";

import React, { useState } from "react";
import type { Video } from "@/db/schema";
import { Plus, Check, X, ListMusic, FolderPlus, Sparkles } from "lucide-react";

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  videoIds: number[];
  createdAt: string;
}

interface AddToPlaylistModalProps {
  video: Video | null;
  isOpen: boolean;
  onClose: () => void;
  playlists: Playlist[];
  onCreatePlaylist: (name: string, description?: string) => Playlist;
  onToggleSongInPlaylist: (playlistId: string, videoId: number) => void;
}

export function AddToPlaylistModal({
  video,
  isOpen,
  onClose,
  playlists,
  onCreatePlaylist,
  onToggleSongInPlaylist,
}: AddToPlaylistModalProps) {
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen || !video) return null;

  const handleCreateNew = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;

    const created = onCreatePlaylist(trimmed);
    onToggleSongInPlaylist(created.id, video.id);
    setNewPlaylistName("");
    setFeedback(`Created "${trimmed}" and added song! ✓`);
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#141419] p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF9000]/20 text-[#FF9000]">
              <ListMusic className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-white">Add to Playlist</h3>
              <p className="text-[11px] text-zinc-400 line-clamp-1">
                "{video.title}"
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Feedback message */}
        {feedback && (
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 p-2 text-xs font-bold text-emerald-400">
            {feedback}
          </div>
        )}

        {/* Existing Playlists Checklist */}
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {playlists.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-zinc-500">
              No playlists yet. Create your first playlist below!
            </div>
          ) : (
            playlists.map((pl) => {
              const inPlaylist = pl.videoIds.includes(video.id);

              return (
                <button
                  key={pl.id}
                  onClick={() => {
                    onToggleSongInPlaylist(pl.id, video.id);
                    setFeedback(
                      inPlaylist
                        ? `Removed from "${pl.name}"`
                        : `Added to "${pl.name}" ✓`
                    );
                    setTimeout(() => setFeedback(null), 2500);
                  }}
                  className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left transition cursor-pointer border ${
                    inPlaylist
                      ? "bg-[#FF9000]/15 border-[#FF9000]/40 text-white"
                      : "bg-[#0B0B0E] border-white/10 text-zinc-300 hover:border-white/20 hover:text-white"
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-bold block truncate">
                      {pl.name}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400">
                      {pl.videoIds.length} {pl.videoIds.length === 1 ? "track" : "tracks"}
                    </span>
                  </div>

                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      inPlaylist
                        ? "bg-[#FF9000] border-[#FF9000] text-[#0B0B0E]"
                        : "border-white/20 bg-transparent text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Create New Playlist Input */}
        <form onSubmit={handleCreateNew} className="pt-2 border-t border-white/10 space-y-2">
          <label className="block text-[11px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
            Create New Playlist
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              required
              placeholder="e.g. Synthwave Night Drive, Gym Hype..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              className="flex-1 rounded-xl border border-white/15 bg-[#0B0B0E] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-[#FF9000] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newPlaylistName.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#FF9000] hover:bg-[#ffa834] px-3.5 py-2 text-xs font-extrabold text-[#0B0B0E] transition cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create</span>
            </button>
          </div>
        </form>

        <div className="pt-2 text-right">
          <button
            onClick={onClose}
            className="rounded-xl bg-white/10 px-4 py-1.5 text-xs font-bold text-zinc-300 hover:text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

