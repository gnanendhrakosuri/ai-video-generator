import { z } from "zod";
import { connectDB } from "@/db/connect";
import { User } from "@/db/models";
import {
  getAuthSecret,
  hashPassword,
  signSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { okJson, errorJson } from "@/lib/api-response";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72, "Password must be at most 72 characters."),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return errorJson(
        "RATE_LIMITED",
        `Too many registration attempts. Try again in ${rate.retryAfterSec}s.`,
        429
      );
    }
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return errorJson(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid registration details.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { name, email, password } = parsed.data;

    // Validate AUTH_SECRET before persisting user to avoid orphaned accounts
    getAuthSecret();

    await connectDB();

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return errorJson(
        "EMAIL_EXISTS",
        "An account with this email already exists.",
        409
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: "user",
      lastLoginAt: new Date(),
    });

    const sessionUser = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    };

    const token = await signSessionToken(sessionUser);
    await setSessionCookie(token);

    return okJson(
      {
        user: {
          id: sessionUser.id,
          email: sessionUser.email,
          name: sessionUser.name,
          role: sessionUser.role,
        },
      },
      201
    );
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: number }).code === 11000
    ) {
      return errorJson(
        "EMAIL_EXISTS",
        "An account with this email already exists.",
        409
      );
    }
    console.error("POST /api/auth/register error:", err);
    return errorJson(
      "INTERNAL_ERROR",
      "Unable to create account right now.",
      500
    );
  }
}
