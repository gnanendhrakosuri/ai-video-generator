import crypto from "node:crypto";
import { z } from "zod";
import { connectDB } from "@/db/connect";
import { User } from "@/db/models";
import { hashPassword } from "@/lib/auth";
import { okJson, errorJson } from "@/lib/api-response";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const resetPasswordSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[0-9a-f]{64}$/i, "Invalid reset token."),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72, "Password must be at most 72 characters."),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`reset-password:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return errorJson(
        "RATE_LIMITED",
        `Too many reset attempts. Try again in ${rate.retryAfterSec}s.`,
        429
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return errorJson(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid reset payload.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { token, newPassword } = parsed.data;
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    await connectDB();

    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { $gt: new Date() },
    }).select("+resetTokenHash +passwordHash");

    if (!user) {
      return errorJson(
        "INVALID_OR_EXPIRED_TOKEN",
        "This password reset link is invalid or has expired.",
        400
      );
    }

    user.passwordHash = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    user.resetTokenHash = undefined;
    user.resetTokenExpiresAt = undefined;
    await user.save();

    return okJson({ reset: true }, 200);
  } catch (err) {
    console.error("POST /api/auth/reset-password error:", err);
    return errorJson(
      "INTERNAL_ERROR",
      "Unable to reset password right now.",
      500
    );
  }
}
