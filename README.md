# VortexPlay 🎵🎬
**Next-Generation High-Performance Music & Video Streaming Portal**

VortexPlay is an ultra-fast, modern music and video streaming web platform built with Next.js 16, React 19, TypeScript, Tailwind CSS, PostgreSQL, and Drizzle ORM.

---

## ✨ Features

- **Pristine Player Theatre**: Full responsive video and music player with synchronized waveform animations, keyboard shortcuts, quality switching, and subtitle support.
- **Persistent Mini Music Player Dock**: Keeps music playing across page navigation and browser tabs via the HTML5 MediaSession API.
- **HQ Studio Audio Downloader**: Extract clean, high-bitrate studio audio (AAC / M4A / Opus) directly without ads.
- **Dynamic Scrubber & Keyboard Shortcuts**:
  - `Space` / `K`: Toggle Play / Pause (with browser scroll suppression)
  - `←` / `→`: Skip -10s / +10s
  - `M`: Mute / Unmute
  - Interactive scrub bar with glowing completed progress track
- **Live Playback Queue & Custom Playlists**: Add songs to queue, reorder, create playlists, and persist sessions in `localStorage`.
- **Admin Studio Panel**: Instant music video/song link publisher (auto-extracts YouTube metadata, thumbnails, duration, and tags), genre/category manager, blog manager, and sponsor ad zone manager.
- **Sponsor & Ad Zone Controller**: 4 high-density ad placement zones with one-click toggles and custom links.

---

## 🚀 Tech Stack

- **Framework**: Next.js 16 (App Router with Turbopack)
- **UI Library**: React 19 & Lucide Icons
- **Styling**: Tailwind CSS 4
- **Database**: PostgreSQL with Drizzle ORM
- **Audio Extraction**: `@distube/ytdl-core`

---

## 🛠️ Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/arvr1274/vortexplay.git
cd vortexplay
```

### 2. Install dependencies
```bash
npm install
```

### 3. Setup Environment Variables
Create a `.env.local` file in the root directory:
```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/vortexplay
```

### 4. Push Database Schema
```bash
npx drizzle-kit push
```

### 5. Run Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

---

## 📦 Production Build
```bash
npm run build
npm start
```

