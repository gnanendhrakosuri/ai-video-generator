import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { connectDB } from "@/db/connect";
import { User } from "@/db/models";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  type SessionUser,
  verifySessionToken,
} from "@/lib/session";

export {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  type SessionUser,
  getAuthSecret,
  signSessionToken,
  verifySessionToken,
} from "@/lib/session";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Verify the session cookie AND re-fetch the user's live record & role from MongoDB.
 * Use this in sensitive API routes and `/api/admin/*` handlers so role demotions or
 * deleted accounts take effect immediately rather than waiting for JWT expiry.
 */
export async function getVerifiedDbUser(): Promise<SessionUser | null> {
  const session = await getSessionUser();
  if (!session) return null;

  await connectDB();
  const user = await User.findById(session.id)
    .select("_id email name role tokenVersion")
    .lean();

  if (!user) return null;
  if ((user.tokenVersion ?? 0) !== (session.tokenVersion ?? 0)) {
    return null;
  }

  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  };
}
