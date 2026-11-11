import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

export interface SeoMetadata {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  canonicalUrl: string;
  schemaType: string;
}

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  order: integer("order").notNull().default(0),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  username: text("username").notNull(),
  role: text("role").notNull().default("user"), // 'admin' | 'user'
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const videos = pgTable("videos", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
  videoUrl: text("video_url").notNull(),
  thumbnailUrl: text("thumbnail_url").notNull(),
  previewFrames: jsonb("preview_frames").$type<string[]>().notNull().default([]),
  duration: text("duration").notNull().default("04:30"),
  resolution: text("resolution").notNull().default("4K 60FPS"),
  category: text("category").notNull().default("Sci-Fi & Cyberpunk"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  hashtags: jsonb("hashtags").$type<string[]>().notNull().default([]),
  views: integer("views").notNull().default(0),
  likes: integer("likes").notNull().default(0),
  dislikes: integer("dislikes").notNull().default(0),
  ratingSum: integer("rating_sum").notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
  creatorName: text("creator_name").notNull().default("Vortex Studio"),
  creatorVerified: boolean("creator_verified").notNull().default(true),
  subtitlesData: jsonb("subtitles_data").$type<SubtitleCue[]>().notNull().default([]),
  seoMeta: jsonb("seo_meta").$type<SeoMetadata>().notNull(),
  isFeatured: boolean("is_featured").notNull().default(false),
  isTrending: boolean("is_trending").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  videoId: integer("video_id").notNull(),
  userId: integer("user_id"),
  username: text("username").notNull(),
  avatarColor: text("avatar_color").notNull().default("#FF9000"),
  content: text("content").notNull(),
  rating: integer("rating").notNull().default(5),
  likes: integer("likes").notNull().default(0),
  timestampMarker: text("timestamp_marker"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const blogPosts = pgTable("blog_posts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  excerpt: text("excerpt").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull().default("Platform Updates"),
  coverImage: text("cover_image").notNull(),
  authorName: text("author_name").notNull().default("Vortex Admin"),
  readTime: text("read_time").notNull().default("4 min read"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  views: integer("views").notNull().default(120),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const adCampaigns = pgTable("ad_campaigns", {
  id: serial("id").primaryKey(),
  zone: text("zone").notNull(), // 'leaderboard_top' | 'in_feed_native' | 'under_player' | 'sidebar_box'
  sponsorName: text("sponsor_name").notNull(),
  headline: text("headline").notNull(),
  subtext: text("subtext").notNull(),
  ctaText: text("cta_text").notNull(),
  targetUrl: text("target_url").notNull(),
  badgeText: text("badge_text").notNull().default("SPONSORED"),
  accentColor: text("accent_color").notNull().default("#FF9000"),
  mediaUrl: text("media_url"),
  impressions: integer("impressions").notNull().default(1420),
  clicks: integer("clicks").notNull().default(84),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Video = typeof videos.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type BlogPost = typeof blogPosts.$inferSelect;
export type AdCampaign = typeof adCampaigns.$inferSelect;
