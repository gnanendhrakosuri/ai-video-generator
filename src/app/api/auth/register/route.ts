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

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
});

export async function POST(request: Request) {
  try {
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
    };

    const token = await signSessionToken(sessionUser);
    await setSessionCookie(token);

    return okJson({ user: sessionUser }, 201);
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return errorJson(
      "INTERNAL_ERROR",
      "Unable to create account right now.",
      500
    );
  }
}
