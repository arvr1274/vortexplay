"use client";

import React, { useState } from "react";
import type { Video } from "@/db/schema";
import type { Playlist } from "./AddToPlaylistModal";
import {
  ListMusic,
  Play,
  Plus,
  Trash2,
  FolderPlus,
  Sparkles,
  ArrowLeft,
  Shuffle,
  Music,
  Clock,
  CheckCircle2,
} from "lucide-react";

interface PlaylistViewProps {
  playlists: Playlist[];
  videos: Video[];
  onPlaySong: (video: Video) => void;
  onPlayEntirePlaylist: (playlist: Playlist) => void;
  onCreatePlaylist: (name: string, description?: string) => Playlist;
  onDeletePlaylist: (playlistId: string) => void;
  onRemoveSongFromPlaylist: (playlistId: string, videoId: number) => void;
  onAddToQueue: (video: Video) => void;
}

export function PlaylistView({
  playlists,
  videos,
  onPlaySong,
  onPlayEntirePlaylist,
  onCreatePlaylist,
  onDeletePlaylist,
  onRemoveSongFromPlaylist,
  onAddToQueue,
}: PlaylistViewProps) {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    null
  );
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const selectedPlaylist = playlists.find((p) => p.id === selectedPlaylistId);

  // Get full Video objects for the selected playlist
  const selectedTracks: Video[] = selectedPlaylist
    ? selectedPlaylist.videoIds
        .map((id) => videos.find((v) => v.id === id))
        .filter((v): v is Video => Boolean(v))
    : [];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    const pl = onCreatePlaylist(trimmed, newDesc.trim() || undefined);
    setNewTitle("");
    setNewDesc("");
    setShowCreateModal(false);
    setSelectedPlaylistId(pl.id);
    setToast(`Created playlist "${trimmed}"! ✓`);
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Toast */}
      {toast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs font-bold text-emerald-400">
          {toast}
        </div>
      )}

      {/* VIEW A: DETAILED SINGLE PLAYLIST VIEW */}
      {selectedPlaylist ? (
        <div className="space-y-6">
          <button
            onClick={() => setSelectedPlaylistId(null)}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141419] hover:bg-[#1E1E26] px-3.5 py-2 text-xs font-bold text-zinc-300 transition cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 text-[#FF9000]" />
            <span>Back to All Playlists</span>
          </button>

          {/* Playlist Hero Banner */}
          <div className="rounded-2xl border border-white/15 bg-gradient-to-r from-[#1A150E] via-[#141419] to-[#0E0E14] p-5 sm:p-7 shadow-xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 items-center justify-center rounded-2xl bg-[#FF9000]/20 border border-[#FF9000]/40 text-[#FF9000] shadow-lg shadow-[#FF9000]/15">
                  <ListMusic className="h-10 w-10" />
                </div>
                <div className="space-y-1">
                  <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#FF9000]">
                    MUSIC PLAYLIST
                  </span>
                  <h1 className="text-xl sm:text-3xl font-black text-white">
                    {selectedPlaylist.name}
                  </h1>
                  <p className="text-xs text-zinc-400">
                    {selectedPlaylist.description || "Custom user playlist"} •{" "}
                    {selectedTracks.length} {selectedTracks.length === 1 ? "track" : "tracks"}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => onPlayEntirePlaylist(selectedPlaylist)}
                  disabled={selectedTracks.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF9000] hover:bg-[#ffa834] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer shadow-lg shadow-[#FF9000]/25 disabled:opacity-50"
                >
                  <Play className="h-4 w-4 fill-[#0B0B0E]" />
                  <span>Play All Tracks</span>
                </button>

                <button
                  onClick={() => {
                    if (window.confirm(`Delete playlist "${selectedPlaylist.name}"?`)) {
                      onDeletePlaylist(selectedPlaylist.id);
                      setSelectedPlaylistId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2.5 text-xs font-bold text-rose-300 transition cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Playlist</span>
                </button>
              </div>
            </div>
          </div>

          {/* Track List */}
          <div className="space-y-2">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-400">
              Tracks in this Playlist ({selectedTracks.length})
            </h3>

            {selectedTracks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center space-y-2">
                <Music className="h-8 w-8 text-zinc-600 mx-auto" />
                <p className="text-xs text-zinc-400">
                  This playlist is empty.
                </p>
                <p className="text-[11px] text-zinc-600">
                  Browse songs on the Videos tab and click "+ Playlist" to add tracks.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/5 rounded-2xl border border-white/10 bg-[#141419] overflow-hidden">
                {selectedTracks.map((track, idx) => (
                  <div
                    key={track.id}
                    className="flex items-center justify-between p-3 sm:px-4 hover:bg-white/5 transition group"
                  >
                    <div
                      onClick={() => onPlaySong(track)}
                      className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer pr-3"
                    >
                      <span className="font-mono text-xs font-bold text-zinc-500 w-6 shrink-0 text-center group-hover:text-[#FF9000]">
                        {idx + 1}
                      </span>

                      <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-black border border-white/10">
                        <img
                          src={track.thumbnailUrl}
                          alt={track.title}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                          <Play className="h-3.5 w-3.5 fill-[#FF9000] text-[#FF9000] ml-0.5" />
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-[#FF9000] transition">
                          {track.title}
                        </h4>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono">
                          <span>{track.creatorName}</span>
                          <span>•</span>
                          <span className="text-[#00F0FF]">{track.category}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs text-zinc-400 hidden sm:inline">
                        {track.duration}
                      </span>

                      <button
                        onClick={() => {
                          onAddToQueue(track);
                          setToast(`Added "${track.title}" to Queue ✓`);
                          setTimeout(() => setToast(null), 2500);
                        }}
                        className="rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-[11px] font-bold text-zinc-300 hover:text-white cursor-pointer"
                        title="Add to Live Queue"
                      >
                        + Queue
                      </button>

                      <button
                        onClick={() =>
                          onRemoveSongFromPlaylist(selectedPlaylist.id, track.id)
                        }
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                        title="Remove from playlist"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* VIEW B: ALL PLAYLISTS GRID */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FF9000]/15 border border-[#FF9000]/40 px-3 py-1 font-mono text-xs font-bold text-[#FF9000] mb-2">
                <ListMusic className="h-3.5 w-3.5" />
                <span>MUSIC PLAYLISTS & COLLECTIONS</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                Your Saved Playlists ({playlists.length})
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Saved in your browser storage. Plays continuously and will not vanish on refresh or going back.
              </p>
            </div>

            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00F0FF] hover:bg-[#3bf4ff] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] transition cursor-pointer shadow-lg shadow-[#00F0FF]/20 self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>+ Create Playlist</span>
            </button>
          </div>

          {/* PLAYLIST CARDS GRID */}
          {playlists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#141419]/50 p-12 text-center space-y-4">
              <FolderPlus className="h-12 w-12 text-zinc-600 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">
                  No Playlists Created Yet
                </h3>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Create custom collections for your favorite workout beats, chill background music, or cyberpunk playlists.
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF9000] px-5 py-2.5 text-xs font-extrabold uppercase text-[#0B0B0E] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create Your First Playlist</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {playlists.map((pl) => {
                // Find thumbnail from first video in playlist
                const firstVideo = videos.find((v) => pl.videoIds.includes(v.id));

                return (
                  <div
                    key={pl.id}
                    className="rounded-2xl border border-white/10 bg-[#141419] overflow-hidden hover:border-[#FF9000]/40 transition duration-300 flex flex-col justify-between group shadow-lg"
                  >
                    <div>
                      {/* Cover Collage */}
                      <div
                        onClick={() => setSelectedPlaylistId(pl.id)}
                        className="relative aspect-video w-full bg-[#0B0B0E] overflow-hidden cursor-pointer"
                      >
                        {firstVideo ? (
                          <img
                            src={firstVideo.thumbnailUrl}
                            alt={pl.name}
                            className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-[#1C1812] to-[#0E0E14]">
                            <ListMusic className="h-10 w-10 text-[#FF9000]/60" />
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-3">
                          <span className="font-mono text-[10px] font-bold text-white bg-black/70 px-2 py-0.5 rounded-md border border-white/10">
                            {pl.videoIds.length} {pl.videoIds.length === 1 ? "track" : "tracks"}
                          </span>
                        </div>

                        {/* Hover Play Button */}
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition duration-200">
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FF9000] text-[#0B0B0E] shadow-xl shadow-[#FF9000]/40">
                            <Play className="h-5 w-5 fill-[#0B0B0E] ml-0.5" />
                          </div>
                        </div>
                      </div>

                      {/* Info */}
                      <div className="p-3.5 space-y-1">
                        <h3
                          onClick={() => setSelectedPlaylistId(pl.id)}
                          className="text-sm font-bold text-white hover:text-[#FF9000] cursor-pointer transition truncate"
                        >
                          {pl.name}
                        </h3>
                        <p className="text-[11px] text-zinc-400 line-clamp-1">
                          {pl.description || "Custom Playlist"}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer Actions */}
                    <div className="p-3.5 pt-0 flex items-center justify-between border-t border-white/5 pt-2.5">
                      <button
                        onClick={() => onPlayEntirePlaylist(pl)}
                        disabled={pl.videoIds.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF9000]/15 hover:bg-[#FF9000] border border-[#FF9000]/30 hover:border-[#FF9000] px-3 py-1.5 font-mono text-xs font-bold text-[#FF9000] hover:text-[#0B0B0E] transition cursor-pointer disabled:opacity-40"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Play All</span>
                      </button>

                      <button
                        onClick={() => setSelectedPlaylistId(pl.id)}
                        className="font-mono text-xs text-zinc-400 hover:text-white cursor-pointer"
                      >
                        View Tracks →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CREATE PLAYLIST MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-[#00F0FF]/40 bg-[#141419] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00F0FF]/20 text-[#00F0FF]">
                  <Plus className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-bold text-white">Create New Music Playlist</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Playlist Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Synthwave Night Drive, Gym Hype"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0E] px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Best 4K bass drops and synth tracks for late night coding"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B0B0E] px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#00F0FF] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newTitle.trim()}
                  className="rounded-xl bg-[#00F0FF] hover:bg-[#3bf4ff] px-5 py-2 text-xs font-extrabold uppercase text-[#0B0B0E] cursor-pointer shadow-lg shadow-[#00F0FF]/20"
                >
                  Create Playlist
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

