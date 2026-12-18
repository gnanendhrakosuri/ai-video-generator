import { z } from "zod";
import { connectDB } from "@/db/connect";
import { Project } from "@/db/models";
import { getVerifiedDbUser } from "@/lib/auth";
import { okJson, errorJson } from "@/lib/api-response";
import { ALLOWED_VOICE_IDS } from "@/lib/project-constants";

const createProjectSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  topic: z
    .string()
    .trim()
    .min(3, "Topic must be at least 3 characters.")
    .max(500),
  targetDurationSec: z.coerce.number().int().min(15).max(300).default(60),
  aspectRatio: z.enum(["9:16", "16:9"]).default("9:16"),
  language: z.enum(["en-IN", "te-IN"]).default("en-IN"),
  voiceId: z.enum(ALLOWED_VOICE_IDS).default("en-IN-NeerjaExpressiveNeural"),
  generationMode: z.enum(["standard", "premium"]).default("standard"),
});

export async function GET(request: Request) {
  try {
    const user = await getVerifiedDbUser();
    if (!user) {
      return errorJson("UNAUTHORIZED", "Authentication required.", 401);
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.trim();
    const rawPage = Number(searchParams.get("page"));
    const rawLimit = Number(searchParams.get("limit"));
    const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
    const limit = Number.isFinite(rawLimit)
      ? Math.min(50, Math.max(1, Math.floor(rawLimit)))
      : 20;

    const filter: Record<string, unknown> = { userId: user.id };
    if (
      status &&
      ["draft", "processing", "completed", "failed"].includes(status)
    ) {
      filter.status = status;
    }
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ title: regex }, { topic: regex }];
    }

    await connectDB();

    const [items, total] = await Promise.all([
      Project.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select(
          "_id title topic status targetDurationSec aspectRatio language voiceId generationMode durationSec outputVideoKey createdAt updatedAt"
        )
        .lean(),
      Project.countDocuments(filter),
    ]);

    return okJson(
      {
        items: items.map((p) => ({
          id: p._id.toString(),
          title: p.title,
          topic: p.topic,
          status: p.status,
          targetDurationSec: p.targetDurationSec,
          aspectRatio: p.aspectRatio,
          language: p.language,
          voiceId: p.voiceId,
          generationMode: p.generationMode,
          durationSec: p.durationSec ?? null,
          hasVideo: Boolean(p.outputVideoKey),
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        })),
        total,
        page,
        limit,
      },
      200
    );
  } catch (err) {
    console.error("GET /api/projects error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to load projects.", 500);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getVerifiedDbUser();
    if (!user) {
      return errorJson("UNAUTHORIZED", "Authentication required.", 401);
    }

    const body = await request.json().catch(() => null);
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return errorJson(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid project data.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const data = parsed.data;
    const derivedTitle =
      data.title ||
      (data.topic.length > 60 ? `${data.topic.slice(0, 57)}...` : data.topic);

    await connectDB();

    const project = await Project.create({
      userId: user.id,
      title: derivedTitle,
      topic: data.topic,
      targetDurationSec: data.targetDurationSec,
      aspectRatio: data.aspectRatio,
      language: data.language,
      voiceId: data.voiceId,
      generationMode: data.generationMode,
      status: "draft",
    });

    return okJson(
      {
        project: {
          id: project._id.toString(),
          title: project.title,
          topic: project.topic,
          status: project.status,
          targetDurationSec: project.targetDurationSec,
          aspectRatio: project.aspectRatio,
          language: project.language,
          voiceId: project.voiceId,
          generationMode: project.generationMode,
          durationSec: project.durationSec ?? null,
          hasVideo: false,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        },
      },
      201
    );
  } catch (err) {
    console.error("POST /api/projects error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to create project.", 500);
  }
}
