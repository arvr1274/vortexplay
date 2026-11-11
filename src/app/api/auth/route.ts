import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq } from "drizzle-orm";
import {
  COOKIE_NAME,
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const cookieVal = request.cookies.get(COOKIE_NAME)?.value;
    if (!cookieVal) {
      return NextResponse.json({ user: null });
    }

    const sessionUser = verifySessionToken(cookieVal);
    if (!sessionUser) {
      const response = NextResponse.json({ user: null });
      response.cookies.delete(COOKIE_NAME);
      return response;
    }

    const [found] = await db
      .select({
        id: users.id,
        email: users.email,
        username: users.username,
        role: users.role,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(eq(users.id, sessionUser.id));

    if (!found) {
      const response = NextResponse.json({ user: null });
      response.cookies.delete(COOKIE_NAME);
      return response;
    }

    return NextResponse.json({ user: found });
  } catch (error) {
    console.error("GET /api/auth error:", error);
    return NextResponse.json({ user: null });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const mode = body.mode || "login";
    const email = (body.email || "").trim().toLowerCase();
    const password = (body.password || "").trim();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    if (mode === "signup") {
      const username =
        (body.username || "").trim() || email.split("@")[0] || "MusicFan";

      const existing = await db
        .select()
        .from(users)
        .where(eq(users.email, email));

      if (existing.length > 0) {
        return NextResponse.json(
          { error: "An account with this email already exists" },
          { status: 409 }
        );
      }

      // Default role is user. Admin email can only be created via env or pre-seeded
      const role = "user";
      const hashedPassword = hashPassword(password);

      const [created] = await db
        .insert(users)
        .values({
          email,
          passwordHash: hashedPassword,
          username,
          role,
          avatarUrl:
            "https://images.pexels.com/photos/8107911/pexels-photo-8107911.jpeg?auto=compress&cs=tinysrgb&dpr=1&fit=crop&h=200&w=200",
        })
        .returning();

      const userPayload = {
        id: created.id,
        email: created.email,
        username: created.username,
        role: created.role,
        avatarUrl: created.avatarUrl,
      };

      const token = createSessionToken(userPayload);
      const response = NextResponse.json({ user: userPayload });

      response.cookies.set(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days
      });

      return response;
    }

    // Login mode
    const [found] = await db
      .select()
      .from(users)
      .where(eq(users.email, email));

    if (!found || !verifyPassword(password, found.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // If password was legacy plain text, upgrade it to scrypt hash on successful login
    if (!found.passwordHash.includes(":")) {
      try {
        await db
          .update(users)
          .set({ passwordHash: hashPassword(password) })
          .where(eq(users.id, found.id));
      } catch (e) {
        console.error("Failed to upgrade legacy password hash:", e);
      }
    }

    const userPayload = {
      id: found.id,
      email: found.email,
      username: found.username,
      role: found.role,
      avatarUrl: found.avatarUrl,
    };

    const token = createSessionToken(userPayload);
    const response = NextResponse.json({ user: userPayload, token });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth error:", error);
    return NextResponse.json(
      { error: "Authentication failed. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete(COOKIE_NAME);
  return response;
}
