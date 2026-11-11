import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "VortexPlay Music | 4K Music Videos, Songs & Audio Streaming",
  description:
    "Stream 4K music videos, studio songs, live acoustic sets, and electronic beats with dynamic audio wave visualizers, theatre playback, and instant song link publishing.",
  keywords: [
    "music videos 4k",
    "song streaming portal",
    "electronic edm",
    "pop music",
    "hip hop",
    "lo-fi beats",
    "acoustic live",
    "vortexplay music",
  ],
  openGraph: {
    title: "VortexPlay Music | 4K Music Videos & Studio Audio",
    description:
      "Premier music streaming platform with real-time waveform visualizers, genre filtering, theatre playback, and instant admin song publishing.",
    type: "website",
    siteName: "VortexPlay Music",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#0B0B0E] text-[#F4F4F6] antialiased selection:bg-[#FF9000] selection:text-[#0B0B0E]">
        {children}
      </body>
    </html>
  );
}
