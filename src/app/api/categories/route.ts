import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { categories, videos } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getAdminFromRequest } from "@/lib/auth";
import { eq, asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const all = await db
      .select()
      .from(categories)
      .orderBy(asc(categories.order), asc(categories.name));

    return NextResponse.json({ categories: all });
  } catch (error) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json(
      { error: "Failed to fetch categories" },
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
    const name = (body.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "Category name is required" },
        { status: 400 }
      );
    }

    const slug =
      (body.slug || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const existing = await db
      .select()
      .from(categories)
      .where(eq(categories.slug, slug));

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "A category with this name or slug already exists" },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(categories)
      .values({
        name,
        slug,
        description: body.description || `All ${name} songs and music videos.`,
        order: Number(body.order) || 50,
        isDefault: false,
      })
      .returning();

    return NextResponse.json({ category: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/categories error:", error);
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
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
    let id = Number(body.id);
    const oldName = body.oldName ? String(body.oldName).trim() : null;

    let current = null;
    if (id && !Number.isNaN(id)) {
      const [found] = await db.select().from(categories).where(eq(categories.id, id));
      current = found;
    } else if (oldName) {
      const [found] = await db.select().from(categories).where(eq(categories.name, oldName));
      current = found;
      if (current) id = current.id;
    }

    if (!current) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const updateData: Partial<typeof categories.$inferInsert> = {};
    if (body.name) {
      const newName = String(body.name).trim();
      updateData.name = newName;
      updateData.slug = newName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      // Also cascade update videos using the old category name
      await db
        .update(videos)
        .set({ category: newName })
        .where(eq(videos.category, current.name));
    }

    if (body.description !== undefined) {
      updateData.description = body.description ? String(body.description).trim() : null;
    }

    if (body.order !== undefined) {
      updateData.order = Number(body.order);
    }

    const [updated] = await db
      .update(categories)
      .set(updateData)
      .where(eq(categories.id, id))
      .returning();

    return NextResponse.json({ category: updated });
  } catch (error) {
    console.error("PATCH /api/categories error:", error);
    return NextResponse.json(
      { error: "Failed to update category" },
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
    let id = Number(searchParams.get("id"));
    let name = searchParams.get("name");

    if (!id && !name) {
      try {
        const body = await request.json();
        if (body.id) id = Number(body.id);
        if (body.name) name = String(body.name).trim();
      } catch {}
    }

    let targetCategory = null;
    if (id && !Number.isNaN(id)) {
      const [found] = await db.select().from(categories).where(eq(categories.id, id));
      targetCategory = found;
    } else if (name) {
      const [found] = await db.select().from(categories).where(eq(categories.name, name));
      targetCategory = found;
    }

    if (!targetCategory) {
      return NextResponse.json(
        { error: "Category not found or invalid identifier provided" },
        { status: 404 }
      );
    }

    // Safely delete category
    await db.delete(categories).where(eq(categories.id, targetCategory.id));

    // Update any videos currently using this deleted category to fallback to default
    await db
      .update(videos)
      .set({ category: "Electronic & EDM" })
      .where(eq(videos.category, targetCategory.name));

    return NextResponse.json({
      success: true,
      deletedId: targetCategory.id,
      deletedName: targetCategory.name,
    });
  } catch (error) {
    console.error("DELETE /api/categories error:", error);
    return NextResponse.json(
      { error: "Failed to delete category" },
      { status: 500 }
    );
  }
}
