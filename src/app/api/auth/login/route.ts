import { z } from "zod";
import { connectDB } from "@/db/connect";
import { User } from "@/db/models";
import {
  verifyPassword,
  signSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { okJson, errorJson } from "@/lib/api-response";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return errorJson(
        "RATE_LIMITED",
        `Too many login attempts. Try again in ${rate.retryAfterSec}s.`,
        429
      );
    }
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return errorJson(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid login credentials.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { email, password } = parsed.data;

    await connectDB();

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return errorJson(
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
        401
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return errorJson(
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
        401
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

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
      200
    );
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return errorJson(
      "INTERNAL_ERROR",
      "Unable to sign in right now.",
      500
    );
  }
}
