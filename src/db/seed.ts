import { db } from "./index";
import { neon } from "@neondatabase/serverless";
import {
  users,
  videos,
  comments,
  blogPosts,
  adCampaigns,
  categories,
} from "./schema";
import { count, eq } from "drizzle-orm";
import { hashPassword } from "@/lib/auth";

let isInitialized = false;

export const DEFAULT_MUSIC_CATEGORIES = [
  { name: "Electronic & EDM", slug: "electronic-edm", order: 1 },
  { name: "Pop & Hits", slug: "pop-hits", order: 2 },
  { name: "Hip-Hop & Rap", slug: "hip-hop-rap", order: 3 },
  { name: "Lo-Fi & Chill Beats", slug: "lo-fi-chill-beats", order: 4 },
  { name: "Rock & Metal", slug: "rock-metal", order: 5 },
  { name: "R&B & Soul", slug: "r-and-b-soul", order: 6 },
  { name: "Acoustic & Indie", slug: "acoustic-indie", order: 7 },
  { name: "Bollywood & Indian", slug: "bollywood-indian", order: 8 },
  { name: "Classical & Piano", slug: "classical-piano", order: 9 },
  { name: "Jazz & Blues", slug: "jazz-blues", order: 10 },
  { name: "Synthwave & Cyberbeats", slug: "synthwave-cyberbeats", order: 11 },
];

export async function ensureSeeded() {
  if (isInitialized) return;

  try {
    // Ensure all tables exist via idempotent DDL
    const sql = neon(process.env.DATABASE_URL!);
    await sql`
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        slug TEXT NOT NULL UNIQUE,
        description TEXT,
        "order" INTEGER NOT NULL DEFAULT 0,
        is_default BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        username TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        avatar_url TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS videos (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        slug TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL,
        video_url TEXT NOT NULL,
        thumbnail_url TEXT NOT NULL,
        preview_frames JSONB NOT NULL DEFAULT '[]'::jsonb,
        duration TEXT NOT NULL DEFAULT '03:45',
        resolution TEXT NOT NULL DEFAULT '4K 60FPS',
        category TEXT NOT NULL DEFAULT 'Pop & Hits',
        tags JSONB NOT NULL DEFAULT '[]'::jsonb,
        hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
        views INTEGER NOT NULL DEFAULT 0,
        likes INTEGER NOT NULL DEFAULT 0,
        dislikes INTEGER NOT NULL DEFAULT 0,
        rating_sum INTEGER NOT NULL DEFAULT 0,
        rating_count INTEGER NOT NULL DEFAULT 0,
        creator_name TEXT NOT NULL DEFAULT 'Vortex Music Studio',
        creator_verified BOOLEAN NOT NULL DEFAULT true,
        subtitles_data JSONB NOT NULL DEFAULT '[]'::jsonb,
        seo_meta JSONB NOT NULL,
        is_featured BOOLEAN NOT NULL DEFAULT false,
        is_trending BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS comments (
        id SERIAL PRIMARY KEY,
        video_id INTEGER NOT NULL,
        user_id INTEGER,
        username TEXT NOT NULL,
        avatar_color TEXT NOT NULL DEFAULT '#FF9000',
        content TEXT NOT NULL,
        rating INTEGER NOT NULL DEFAULT 5,
        likes INTEGER NOT NULL DEFAULT 0,
        timestamp_marker TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS blog_posts (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        excerpt TEXT NOT NULL,
        content TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Music Releases',
        cover_image TEXT NOT NULL,
        author_name TEXT NOT NULL DEFAULT 'Vortex Music Editor',
        read_time TEXT NOT NULL DEFAULT '3 min read',
        tags JSONB NOT NULL DEFAULT '[]'::jsonb,
        views INTEGER NOT NULL DEFAULT 120,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS ad_campaigns (
        id SERIAL PRIMARY KEY,
        zone TEXT NOT NULL,
        sponsor_name TEXT NOT NULL,
        headline TEXT NOT NULL,
        subtext TEXT NOT NULL,
        cta_text TEXT NOT NULL,
        target_url TEXT NOT NULL,
        badge_text TEXT NOT NULL DEFAULT 'SPONSORED',
        accent_color TEXT NOT NULL DEFAULT '#FF9000',
        media_url TEXT,
        impressions INTEGER NOT NULL DEFAULT 1420,
        clicks INTEGER NOT NULL DEFAULT 84,
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `;

    // 1. Seed Categories if empty
    const existingCats = await db.select({ value: count() }).from(categories);
    if ((existingCats[0]?.value ?? 0) === 0) {
      for (const cat of DEFAULT_MUSIC_CATEGORIES) {
        await db.insert(categories).values({
          name: cat.name,
          slug: cat.slug,
          order: cat.order,
          isDefault: true,
          description: `All ${cat.name} songs, tracks, and official music videos.`,
        });
      }
    }

    // 2. Seed Users if empty
    const existingUsers = await db.select({ value: count() }).from(users);
    const adminEmail = process.env.ADMIN_EMAIL || "admin@vortexplay.io";
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin@Vortex2026!#";

    if ((existingUsers[0]?.value ?? 0) === 0) {
      await db.insert(users).values([
        {
          email: adminEmail,
          passwordHash: hashPassword(adminPassword),
          username: "VortexAdmin",
          role: "admin",
          avatarUrl:
            "https://images.pexels.com/photos/8108327/pexels-photo-8108327.jpeg?auto=compress&cs=tinysrgb&dpr=1&fit=crop&h=200&w=200",
        },
      ]);
    } else {
      // Ensure admin has a cryptographically hashed password
      const [adminRecord] = await db
        .select()
        .from(users)
        .where(eq(users.role, "admin"));
      if (adminRecord && !adminRecord.passwordHash.includes(":")) {
        await db
          .update(users)
          .set({ passwordHash: hashPassword(adminPassword) })
          .where(eq(users.id, adminRecord.id));
      }
    }

    // 3. Seed Music Videos if empty
    const existingVideos = await db.select({ value: count() }).from(videos);
    if ((existingVideos[0]?.value ?? 0) === 0) {
      const defaultSubtitles = [
        { start: 0, end: 4, text: "[VortexPlay Lossless Audio Stream Initialized — 320kbps Master]" },
        { start: 4, end: 12, text: "♪ [Rhythmic synth pulses and acoustic melodies play] ♪" },
        { start: 12, end: 24, text: "High-definition sound waves matched with 4K 60FPS video playback." },
        { start: 24, end: 45, text: "♪ [Full instrumental chorus and bass harmony drops] ♪" },
      ];

      await db.insert(videos).values([
        {
          title: "Synthwave Nocturne: Modular Analog Synthesizer Session",
          subtitle: "Live Modular Synth Performance in Tokyo Skyline at 4K 60FPS",
          slug: "synthwave-nocturne-modular-session-4k",
          description:
            "A rich live recording of analog Moog and Prophet modular synthesizers performing layered 80s retrowave arpeggios, fat sub-bass lines, and filtered delay sequences. Mastered in 24-bit studio fidelity.",
          videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
          thumbnailUrl: "https://images.pexels.com/photos/14044350/pexels-photo-14044350.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          previewFrames: [
            "https://images.pexels.com/photos/14044350/pexels-photo-14044350.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
            "https://images.pexels.com/photos/8107911/pexels-photo-8107911.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
            "https://images.pexels.com/photos/17095799/pexels-photo-17095799.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          ],
          duration: "03:45",
          resolution: "4K 60FPS",
          category: "Synthwave & Cyberbeats",
          tags: ["Synthwave", "Modular Synth", "Electronic", "Live Session", "Lossless Audio"],
          hashtags: ["#synthwave", "#retrowave", "#electronicmusic", "#neonvibes", "#lofi"],
          views: 489200,
          likes: 42100,
          dislikes: 310,
          ratingSum: 2350,
          ratingCount: 480,
          creatorName: "Kuroshio Synth Collective",
          creatorVerified: true,
          subtitlesData: defaultSubtitles,
          seoMeta: {
            metaTitle: "Synthwave Nocturne Live Analog Session 4K | VortexPlay Music",
            metaDescription: "Stream the live analog modular synth performance in lossless 4K audio.",
            keywords: ["synthwave music video", "modular synth live", "retrowave song"],
            canonicalUrl: "https://vortexplay.io/watch/synthwave-nocturne-modular-session-4k",
            schemaType: "MusicVideoObject",
          },
          isFeatured: true,
          isTrending: true,
        },
        {
          title: "Tokyo Cyber-Pulse: Future Bass & EDM Festival Anthem",
          subtitle: "High-Energy Festival Drop with Melodic Vocal Chops & 808 Bass",
          slug: "tokyo-cyber-pulse-future-bass-edm",
          description:
            "A high-energy future bass track featuring punchy sidechained supersaws, crystal-clear vocal leads, and driving sub-bass. Recorded and mixed for festival speaker systems and OLED visualizers.",
          videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
          thumbnailUrl: "https://images.pexels.com/photos/8108316/pexels-photo-8108316.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          previewFrames: [
            "https://images.pexels.com/photos/8108316/pexels-photo-8108316.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
            "https://images.pexels.com/photos/28122495/pexels-photo-28122495.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          ],
          duration: "03:15",
          resolution: "4K 60FPS",
          category: "Electronic & EDM",
          tags: ["EDM", "Future Bass", "Festival", "Drop", "Dance"],
          hashtags: ["#edm", "#futurebass", "#electronicmusic", "#dance", "#musicvideo"],
          views: 612400,
          likes: 58900,
          dislikes: 420,
          ratingSum: 2890,
          ratingCount: 590,
          creatorName: "Neon Bass Laboratory",
          creatorVerified: true,
          subtitlesData: defaultSubtitles,
          seoMeta: {
            metaTitle: "Tokyo Cyber-Pulse 4K Future Bass Anthem | VortexPlay Music",
            metaDescription: "Official future bass and EDM music video streaming in ultra-high fidelity.",
            keywords: ["future bass 4k", "edm music video", "electronic dance song"],
            canonicalUrl: "https://vortexplay.io/watch/tokyo-cyber-pulse-future-bass-edm",
            schemaType: "MusicVideoObject",
          },
          isFeatured: true,
          isTrending: true,
        },
        {
          title: "Alpine Reverie: Acoustic Fingerstyle Guitar & Nature Soundscape",
          subtitle: "Peaceful Meditation, Acoustic Strings & Ambient Pine Frequencies",
          slug: "alpine-reverie-acoustic-fingerstyle-guitar",
          description:
            "Relax to warm steel-string acoustic guitar melodies recorded in high mountain acoustics. Mastered with zero dynamic compression for crystal-clear string harmonics and room ambience.",
          videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
          thumbnailUrl: "https://images.pexels.com/photos/8774730/pexels-photo-8774730.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          previewFrames: [
            "https://images.pexels.com/photos/8774730/pexels-photo-8774730.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
            "https://images.pexels.com/photos/9291245/pexels-photo-9291245.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          ],
          duration: "04:15",
          resolution: "4K HDR",
          category: "Acoustic & Indie",
          tags: ["Acoustic", "Fingerstyle", "Indie Folk", "Chill", "Relaxation"],
          hashtags: ["#acoustic", "#fingerstyle", "#indiefolk", "#chillvibes", "#guitar"],
          views: 382900,
          likes: 36700,
          dislikes: 120,
          ratingSum: 1980,
          ratingCount: 405,
          creatorName: "Nordic Acoustic Lab",
          creatorVerified: true,
          subtitlesData: defaultSubtitles,
          seoMeta: {
            metaTitle: "Alpine Reverie Acoustic Guitar 4K | VortexPlay Music",
            metaDescription: "Peaceful acoustic guitar fingerstyle melodies recorded with audiophile clarity.",
            keywords: ["acoustic guitar video", "fingerstyle guitar", "relaxing music"],
            canonicalUrl: "https://vortexplay.io/watch/alpine-reverie-acoustic-fingerstyle-guitar",
            schemaType: "MusicVideoObject",
          },
          isFeatured: false,
          isTrending: true,
        },
        {
          title: "Midnight Touge Phonk: Saturated Cowbell & Heavy 808 Drift Trap",
          subtitle: "Memphis Vocal Chops & Tape Distortion Drift Car Beats",
          slug: "midnight-touge-phonk-drift-trap",
          description:
            "Hard-hitting drift phonk with distorted cowbells, punchy kicks, and lo-fi tape saturation. Perfect soundtrack for night driving and workout energy.",
          videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
          thumbnailUrl: "https://images.pexels.com/photos/29739088/pexels-photo-29739088.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          previewFrames: [
            "https://images.pexels.com/photos/29739088/pexels-photo-29739088.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
            "https://images.pexels.com/photos/9280717/pexels-photo-9280717.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          ],
          duration: "02:50",
          resolution: "4K 60FPS",
          category: "Hip-Hop & Rap",
          tags: ["Phonk", "Drift Phonk", "Trap", "Bass Boosted", "Memphis"],
          hashtags: ["#phonk", "#driftphonk", "#trapmusic", "#bassboost", "#hiphop"],
          views: 742100,
          likes: 71200,
          dislikes: 540,
          ratingSum: 3510,
          ratingCount: 720,
          creatorName: "Apex Bass Syndicate",
          creatorVerified: true,
          subtitlesData: defaultSubtitles,
          seoMeta: {
            metaTitle: "Midnight Touge Phonk 4K Bass Anthem | VortexPlay Music",
            metaDescription: "Listen to heavy bass drift phonk and memphis trap with real-time waveform visualizer.",
            keywords: ["phonk music video", "drift phonk bass", "trap song"],
            canonicalUrl: "https://vortexplay.io/watch/midnight-touge-phonk-drift-trap",
            schemaType: "MusicVideoObject",
          },
          isFeatured: false,
          isTrending: true,
        },
        {
          title: "Sintel Philharmonic: Orchestral Dragon Symphony & Choir",
          subtitle: "Live Concert Hall Acoustic Symphony & Choral Masterpiece",
          slug: "sintel-philharmonic-orchestral-symphony",
          description:
            "A full 80-piece symphony orchestra and vocal choir performing the acclaimed fantasy orchestral suite. Dynamic brass fanfares, delicate harp solos, and sweeping strings recorded in 5.1 surround sound.",
          videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
          thumbnailUrl: "https://images.pexels.com/photos/18545010/pexels-photo-18545010.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          previewFrames: [
            "https://images.pexels.com/photos/18545010/pexels-photo-18545010.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
            "https://images.pexels.com/photos/9291245/pexels-photo-9291245.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          ],
          duration: "14:48",
          resolution: "4K HDR",
          category: "Classical & Piano",
          tags: ["Orchestral", "Symphony", "Classical", "Cinematic", "Live Strings"],
          hashtags: ["#classicalmusic", "#orchestral", "#symphony", "#soundtrack", "#choir"],
          views: 529000,
          likes: 49800,
          dislikes: 310,
          ratingSum: 2420,
          ratingCount: 495,
          creatorName: "Amsterdam Open Symphony",
          creatorVerified: true,
          subtitlesData: defaultSubtitles,
          seoMeta: {
            metaTitle: "Sintel Philharmonic Live Orchestra 4K | VortexPlay Music",
            metaDescription: "Live 80-piece symphony orchestra concert recording in pristine 4K HDR.",
            keywords: ["symphony orchestra live", "classical music video", "cinematic orchestral"],
            canonicalUrl: "https://vortexplay.io/watch/sintel-philharmonic-orchestral-symphony",
            schemaType: "MusicVideoObject",
          },
          isFeatured: false,
          isTrending: false,
        },
      ]);
    }

    // 4. Seed Music Blog Posts if empty
    const existingBlogs = await db.select({ value: count() }).from(blogPosts);
    if ((existingBlogs[0]?.value ?? 0) === 0) {
      await db.insert(blogPosts).values([
        {
          title: "Introducing VortexPlay Music: 4K Video Streaming with Studio Lossless Audio",
          slug: "introducing-vortexplay-music-platform",
          excerpt:
            "How our platform delivers uncompressed audio playback, dynamic real-time frequency waveforms, and seamless music video streaming.",
          content: `Welcome to VortexPlay Music — an ultra-modern streaming portal engineered exclusively for music videos, live studio sessions, and audiophile sound fidelity.

### Platform Key Features
1. **Real-time Audio Visualizer Waves**: Experience every frequency bounce with our neon-reactive waveform engine rendered seamlessly during playback.
2. **Instant Link Publishing**: Platform administrators can link any direct audio or video stream in seconds, complete with automatic metadata extraction.
3. **No Login Required for Listeners**: Viewers can freely search, filter by music genre, bookmark songs, and stream without mandatory registration.`,
          category: "Music Releases",
          coverImage: "https://images.pexels.com/photos/14044350/pexels-photo-14044350.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          authorName: "Vortex Music Team",
          readTime: "3 min read",
          tags: ["Release Notes", "Music Tech", "Audio Waves", "4K Video"],
          views: 2410,
        },
        {
          title: "Audio Engineering: Why 60FPS Video + Uncompressed Bitrate Matters for Music",
          slug: "audio-engineering-60fps-lossless-bitrate",
          excerpt:
            "Discover the technical science behind our high-dynamic range audio and jitter-free video synchronization.",
          content: `Most commercial video portals compress audio down to lossy 128kbps codecs, cutting high-end cymbal air and muddying deep sub-bass frequencies below 40Hz.

At VortexPlay Music, we support direct high-bitrate audio streaming, preserving the punch of live drums, vocal warmth, and spatial stereo separation. Combined with adaptive 60FPS visualizers, listeners enjoy an authentic in-studio listening experience.`,
          category: "Audio Codecs",
          coverImage: "https://images.pexels.com/photos/8108316/pexels-photo-8108316.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          authorName: "Vortex Sound Lab",
          readTime: "4 min read",
          tags: ["Audiophile", "Sound Engineering", "Acoustics", "Codecs"],
          views: 1890,
        },
      ]);
    }

    // 5. Seed Audio Gear Ads if empty
    const existingAds = await db.select({ value: count() }).from(adCampaigns);
    if ((existingAds[0]?.value ?? 0) === 0) {
      await db.insert(adCampaigns).values([
        {
          zone: "leaderboard_top",
          sponsorName: "PULSE AUDIO STUDIO DAC-X",
          headline: "Planar Magnetic Studio Headphones & Lossless 32-Bit USB-C DAC",
          subtext: "Hear every sub-bass frequency and acoustic nuance with true studio reference calibration. Code: VORTEXBEATS",
          ctaText: "Shop Gear",
          targetUrl: "#sponsor-pulse-audio",
          badgeText: "STUDIO SPONSOR",
          accentColor: "#FF9000",
          mediaUrl: "https://images.pexels.com/photos/14044350/pexels-photo-14044350.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=300&w=800",
          impressions: 48200,
          clicks: 3410,
          isActive: true,
        },
        {
          zone: "in_feed_native",
          sponsorName: "SYNTHWAVE PRO CLOUD VST",
          headline: "Authentic Vintage 80s Synthesizer Emulations & Analog Filter Plugins",
          subtext: "Over 500 iconic presets used by Grammy-nominated EDM and Synthwave producers.",
          ctaText: "Free 14-Day Trial",
          targetUrl: "#sponsor-synthwave-vst",
          badgeText: "AD • FEATURED VST",
          accentColor: "#00F0FF",
          mediaUrl: "https://images.pexels.com/photos/8108096/pexels-photo-8108096.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          impressions: 31200,
          clicks: 1980,
          isActive: true,
        },
      ]);
    }

    isInitialized = true;
  } catch (error) {
    console.error("Database initialization/seeding error:", error);
  }
}
