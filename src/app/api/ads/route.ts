import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { adCampaigns } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getAdminFromRequest } from "@/lib/auth";
import { eq, sql, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const ads = await db
      .select()
      .from(adCampaigns)
      .orderBy(desc(adCampaigns.createdAt));
    return NextResponse.json({ ads });
  } catch (error) {
    console.error("GET /api/ads error:", error);
    return NextResponse.json(
      { error: "Failed to load ad placements" },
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
    const zone = (body.zone || "in_feed_native").trim().toLowerCase();
    const sponsorName = (body.sponsorName || "").trim();
    const headline = (body.headline || "").trim();
    const subtext = (body.subtext || "").trim();
    const ctaText = (body.ctaText || "Learn More").trim();
    const targetUrl = (body.targetUrl || "").trim();
    const badgeText = (body.badgeText || "SPONSORED").trim();
    const accentColor = (body.accentColor || "#FF9000").trim();
    const mediaUrl = body.mediaUrl?.trim() || null;
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;

    if (!sponsorName || !headline || !subtext || !targetUrl) {
      return NextResponse.json(
        { error: "Sponsor name, headline, description, and target URL are required." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(adCampaigns)
      .values({
        zone,
        sponsorName,
        headline,
        subtext,
        ctaText,
        targetUrl,
        badgeText,
        accentColor,
        mediaUrl,
        impressions: 0,
        clicks: 0,
        isActive,
      })
      .returning();

    return NextResponse.json({ ad: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/ads error:", error);
    return NextResponse.json(
      { error: "Failed to create ad campaign" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const action = body.action;

    // Public click tracking
    if (action === "click") {
      const id = Number(body.id);
      if (!id) {
        return NextResponse.json({ error: "Missing ad ID" }, { status: 400 });
      }
      const [updated] = await db
        .update(adCampaigns)
        .set({ clicks: sql`${adCampaigns.clicks} + 1` })
        .where(eq(adCampaigns.id, id))
        .returning();
      return NextResponse.json({ ad: updated });
    }

    // All other actions require admin privileges
    const admin = getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized. Admin privileges required." },
        { status: 401 }
      );
    }

    // 1-Click Master Switch: Toggle All Ads ON or OFF
    if (action === "toggle-all") {
      const active = Boolean(body.active);
      const updatedList = await db
        .update(adCampaigns)
        .set({ isActive: active })
        .returning();
      return NextResponse.json({
        ads: updatedList,
        allActive: active,
        message: active ? "All ads enabled successfully" : "All ads paused successfully",
      });
    }

    // 1-Click Individual Ad Toggle
    if (action === "toggle") {
      const id = Number(body.id);
      if (!id) {
        return NextResponse.json({ error: "Missing ad ID" }, { status: 400 });
      }

      const [current] = await db
        .select()
        .from(adCampaigns)
        .where(eq(adCampaigns.id, id));
      if (!current) {
        return NextResponse.json({ error: "Ad not found" }, { status: 404 });
      }
      const [updated] = await db
        .update(adCampaigns)
        .set({ isActive: !current.isActive })
        .where(eq(adCampaigns.id, id))
        .returning();
      return NextResponse.json({ ad: updated });
    }

    // Edit / Update Full Ad Details
    if (action === "update") {
      const id = Number(body.id);
      if (!id) {
        return NextResponse.json({ error: "Missing ad ID" }, { status: 400 });
      }

      const updateData: Partial<typeof adCampaigns.$inferInsert> = {};
      if (body.zone !== undefined) updateData.zone = String(body.zone).trim().toLowerCase();
      if (body.sponsorName !== undefined) updateData.sponsorName = String(body.sponsorName).trim();
      if (body.headline !== undefined) updateData.headline = String(body.headline).trim();
      if (body.subtext !== undefined) updateData.subtext = String(body.subtext).trim();
      if (body.ctaText !== undefined) updateData.ctaText = String(body.ctaText).trim();
      if (body.targetUrl !== undefined) updateData.targetUrl = String(body.targetUrl).trim();
      if (body.badgeText !== undefined) updateData.badgeText = String(body.badgeText).trim();
      if (body.accentColor !== undefined) updateData.accentColor = String(body.accentColor).trim();
      if (body.mediaUrl !== undefined) updateData.mediaUrl = body.mediaUrl ? String(body.mediaUrl).trim() : null;
      if (body.isActive !== undefined) updateData.isActive = Boolean(body.isActive);

      const [updated] = await db
        .update(adCampaigns)
        .set(updateData)
        .where(eq(adCampaigns.id, id))
        .returning();

      if (!updated) {
        return NextResponse.json({ error: "Ad not found" }, { status: 404 });
      }

      return NextResponse.json({ ad: updated });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/ads error:", error);
    return NextResponse.json(
      { error: "Failed to update ad campaign" },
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

    if (!id || Number.isNaN(id)) {
      try {
        const body = await request.json();
        id = Number(body.id);
      } catch {}
    }

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "Valid ad ID required" },
        { status: 400 }
      );
    }

    await db.delete(adCampaigns).where(eq(adCampaigns.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("DELETE /api/ads error:", error);
    return NextResponse.json(
      { error: "Failed to delete ad placement" },
      { status: 500 }
    );
  }
}
