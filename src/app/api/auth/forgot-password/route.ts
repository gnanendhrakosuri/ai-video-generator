import crypto from "node:crypto";
import { z } from "zod";
import { connectDB } from "@/db/connect";
import { User } from "@/db/models";
import { okJson, errorJson } from "@/lib/api-response";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
});

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`forgot-password:${ip}`, 5, 60_000);
    if (!rate.allowed) {
      return errorJson(
        "RATE_LIMITED",
        `Too many password reset requests. Try again in ${rate.retryAfterSec}s.`,
        429
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return errorJson(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid email address.",
        400
      );
    }

    const { email } = parsed.data;
    await connectDB();

    const user = await User.findOne({ email });
    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");

      user.resetTokenHash = tokenHash;
      user.resetTokenExpiresAt = new Date(Date.now() + RESET_TTL_MS);
      await user.save();

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

      // TODO: Wire transactional email provider (Resend/SMTP) in production
      if (process.env.NODE_ENV !== "production") {
        console.info(`[auth] Password reset link for ${email}: ${resetUrl}`);
      }
    }

    // Always return sent: true to prevent account enumeration
    return okJson({ sent: true }, 200);
  } catch (err) {
    console.error("POST /api/auth/forgot-password error:", err);
    return errorJson(
      "INTERNAL_ERROR",
      "Unable to process password reset request.",
      500
    );
  }
}
