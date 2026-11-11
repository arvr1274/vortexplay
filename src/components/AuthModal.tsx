"use client";

import React, { useState } from "react";
import { X, KeyRound, UserPlus, LogIn, ShieldAlert } from "lucide-react";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: {
    id: number;
    email: string;
    username: string;
    role: string;
    avatarUrl?: string;
  }) => void;
}

export function AuthModal({ isOpen, onClose, onAuthSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email: email.trim(),
          password,
          username: username.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed. Please check your credentials.");
      } else if (data.user) {
        onAuthSuccess(data.user);
        setEmail("");
        setPassword("");
        setUsername("");
        onClose();
      }
    } catch {
      setError("Network error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#141419] p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF9000] text-[#0B0B0E]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-white">
              {mode === "login"
                ? "Sign In"
                : "Create Account"}
            </h3>
            <p className="text-xs text-zinc-400">
              {mode === "login"
                ? "Sign in with your email or admin credentials"
                : "Join to save watch history, comment, and like songs"}
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0B0B0E] p-1 mb-5 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold uppercase transition cursor-pointer ${
              mode === "login"
                ? "bg-[#FF9000] text-[#0B0B0E]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Login</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold uppercase transition cursor-pointer ${
              mode === "signup"
                ? "bg-[#FF9000] text-[#0B0B0E]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Sign Up</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1">
                Display Name / Handle
              </label>
              <input
                type="text"
                required
                placeholder="e.g. AudiophileProducer"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0B0B0E] px-3.5 py-2.5 text-sm text-white focus:border-[#FF9000] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0B0B0E] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF9000] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0B0B0E] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF9000] focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-300">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#FF9000] hover:bg-[#ffa424] py-3 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0E] shadow-lg shadow-[#FF9000]/25 transition cursor-pointer disabled:opacity-50"
          >
            {loading
              ? "Authenticating..."
              : mode === "login"
                ? "Sign In"
                : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
