import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { blogPosts } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getAdminFromRequest } from "@/lib/auth";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const category = (searchParams.get("category") || "").trim();

    const allPosts = await db
      .select()
      .from(blogPosts)
      .orderBy(desc(blogPosts.createdAt));

    const filtered =
      category && category !== "All"
        ? allPosts.filter((p) => p.category === category)
        : allPosts;

    return NextResponse.json({ blogs: filtered });
  } catch (error) {
    console.error("GET /api/blogs error:", error);
    return NextResponse.json(
      { error: "Failed to load blog posts" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureSeeded();

    const admin = getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized. Admin privileges required." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const title = (body.title || "").trim();
    const content = (body.content || "").trim();

    if (!title || !content) {
      return NextResponse.json(
        { error: "Blog title and content are required" },
        { status: 400 }
      );
    }

    const baseSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = `${baseSlug || "post"}-${Date.now().toString().slice(-5)}`;

    const excerpt =
      (body.excerpt || "").trim() || `${content.slice(0, 145).trim()}...`;

    const category = body.category || "Platform Updates";
    const coverImage =
      body.coverImage?.trim() ||
      "https://images.pexels.com/photos/18545010/pexels-photo-18545010.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200";
    const authorName = body.authorName || "VortexAdmin";
    const readTime = body.readTime || "4 min read";

    const tags: string[] = Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === "string"
        ? body.tags
            .split(",")
            .map((t: string) => t.trim())
            .filter(Boolean)
        : ["Updates", category];

    const [created] = await db
      .insert(blogPosts)
      .values({
        title,
        slug,
        excerpt,
        content,
        category,
        coverImage,
        authorName,
        readTime,
        tags,
        views: 1,
      })
      .returning();

    return NextResponse.json({ blog: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/blogs error:", error);
    return NextResponse.json(
      { error: "Failed to publish blog post" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureSeeded();

    const admin = getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized. Admin privileges required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Missing blog id" }, { status: 400 });
    }
    await db.delete(blogPosts).where(eq(blogPosts.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/blogs error:", error);
    return NextResponse.json(
      { error: "Failed to delete blog post" },
      { status: 500 }
    );
  }
}
