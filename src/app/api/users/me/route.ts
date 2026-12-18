import { z } from "zod";
import { connectDB } from "@/db/connect";
import { User } from "@/db/models";
import {
  getVerifiedDbUser,
  hashPassword,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { okJson, errorJson } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/rate-limit";

const updateMeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(80)
      .optional(),
    currentPassword: z.string().min(1).optional(),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(72, "New password must be at most 72 characters.")
      .optional(),
  })
  .refine(
    (data) => !(data.newPassword && !data.currentPassword),
    {
      message: "Current password is required to set a new password.",
      path: ["currentPassword"],
    }
  );

export async function GET() {
  try {
    const user = await getVerifiedDbUser();
    if (!user) {
      return errorJson("UNAUTHORIZED", "Authentication required.", 401);
    }
    return okJson(user, 200);
  } catch (err) {
    console.error("GET /api/users/me error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to load profile.", 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const sessionUser = await getVerifiedDbUser();
    if (!sessionUser) {
      return errorJson("UNAUTHORIZED", "Authentication required.", 401);
    }

    const body = await request.json().catch(() => null);
    const parsed = updateMeSchema.safeParse(body);
    if (!parsed.success) {
      return errorJson(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid profile update.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { name, currentPassword, newPassword } = parsed.data;
    if (!name && !newPassword) {
      return errorJson(
        "VALIDATION_ERROR",
        "Provide a new name or password to update.",
        400
      );
    }

    await connectDB();

    const user = await User.findById(sessionUser.id).select("+passwordHash");
    if (!user) {
      return errorJson("NOT_FOUND", "User account not found.", 404);
    }

    if (newPassword && currentPassword) {
      const rate = checkRateLimit(`change-password:${sessionUser.id}`, 10, 60_000);
      if (!rate.allowed) {
        return errorJson(
          "RATE_LIMITED",
          `Too many password change attempts. Try again in ${rate.retryAfterSec}s.`,
          429
        );
      }
      const valid = await verifyPassword(currentPassword, user.passwordHash);
      if (!valid) {
        return errorJson(
          "INVALID_PASSWORD",
          "Current password is incorrect.",
          400
        );
      }
      user.passwordHash = await hashPassword(newPassword);
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    }

    if (name) {
      user.name = name;
    }

    await user.save();

    const updated = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    };

    if (name || newPassword) {
      const token = await signSessionToken({
        ...updated,
        tokenVersion: user.tokenVersion ?? 0,
      });
      await setSessionCookie(token);
    }

    return okJson(updated, 200);
  } catch (err) {
    console.error("PATCH /api/users/me error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to update profile.", 500);
  }
}
