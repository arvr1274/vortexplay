import crypto from "crypto";
import { NextRequest } from "next/server";

export const COOKIE_NAME = "vortex_admin_session";

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    "vortex-production-music-auth-secret-super-secure-32chars-min"
  );
}

/**
 * Hash a password using Node.js native crypto scrypt with unique salt.
 * Returns format: "salt:hash"
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return `${salt}:${derivedKey.toString("hex")}`;
}

/**
 * Verify a plaintext password against a stored "salt:hash" or legacy password.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;

  // If hash contains ":", it's in modern "salt:hash" format
  if (storedHash.includes(":")) {
    const [salt, key] = storedHash.split(":");
    if (!salt || !key) return false;
    try {
      const keyBuffer = Buffer.from(key, "hex");
      const derivedKey = crypto.scryptSync(password, salt, 64);
      return crypto.timingSafeEqual(keyBuffer, derivedKey);
    } catch {
      return false;
    }
  }

  // Fallback for legacy plain text passwords during migration
  return password === storedHash;
}

export interface SessionUser {
  id: number;
  email: string;
  username: string;
  role: string;
  avatarUrl?: string | null;
}

/**
 * Creates a signed stateless session token: base64(payload).base64(signature)
 */
export function createSessionToken(user: SessionUser): string {
  const secret = getAuthSecret();
  const payloadStr = JSON.stringify({
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30, // 30 days
  });

  const payloadB64 = Buffer.from(payloadStr).toString("base64url");
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(payloadB64);
  const signature = hmac.digest("base64url");

  return `${payloadB64}.${signature}`;
}

/**
 * Verifies a signed session token. Returns the user payload if valid, or null.
 */
export function verifySessionToken(token: string): SessionUser | null {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return null;
  }

  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return null;

  const secret = getAuthSecret();
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(payloadB64);
  const expectedSignature = hmac.digest("base64url");

  try {
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const payloadJson = Buffer.from(payloadB64, "base64url").toString("utf-8");
    const payload = JSON.parse(payloadJson);

    // Expiration check
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      id: payload.id,
      email: payload.email,
      username: payload.username,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

/**
 * Extract authenticated admin from NextRequest (via cookie or Authorization header).
 */
export function getAdminFromRequest(request: NextRequest): SessionUser | null {
  // Check cookie
  const cookieVal = request.cookies.get(COOKIE_NAME)?.value;
  if (cookieVal) {
    const user = verifySessionToken(cookieVal);
    if (user && user.role === "admin") {
      return user;
    }
  }

  // Check Authorization Bearer header
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const user = verifySessionToken(token);
    if (user && user.role === "admin") {
      return user;
    }
  }

  return null;
}

