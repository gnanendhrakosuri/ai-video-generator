import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/db/connect";
import {
  GenerationJob,
  MediaAsset,
  Project,
  ScheduledPost,
} from "@/db/models";
import { getVerifiedDbUser } from "@/lib/auth";
import { okJson, errorJson } from "@/lib/api-response";
import { ALLOWED_VOICE_IDS } from "@/lib/project-constants";
import { deleteObjects, isStorageConfigured } from "@/lib/storage";

const updateProjectSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty.").max(120).optional(),
  targetDurationSec: z.coerce.number().int().min(15).max(300).optional(),
  voiceId: z.enum(ALLOWED_VOICE_IDS).optional(),
  narrationVolume: z.coerce.number().min(0).max(1).optional(),
});

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedDbUser();
    if (!user) {
      return errorJson("UNAUTHORIZED", "Authentication required.", 401);
    }

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }

    await connectDB();
    const project = await Project.findById(id).lean();
    if (!project) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }
    if (project.userId.toString() !== user.id && user.role !== "admin") {
      return errorJson("FORBIDDEN", "You do not own this project.", 403);
    }

    const latestJob = await GenerationJob.findOne({ projectId: project._id })
      .sort({ createdAt: -1 })
      .lean();

    return okJson(
      {
        project: {
          ...project,
          id: project._id.toString(),
          userId: project.userId.toString(),
        },
        latestJob: latestJob
          ? {
              id: latestJob._id.toString(),
              jobType: latestJob.jobType,
              status: latestJob.status,
              currentStep: latestJob.currentStep ?? null,
              errorMessage: latestJob.errorMessage ?? null,
              createdAt: latestJob.createdAt,
            }
          : null,
      },
      200
    );
  } catch (err) {
    console.error("GET /api/projects/[id] error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to load project.", 500);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedDbUser();
    if (!user) {
      return errorJson("UNAUTHORIZED", "Authentication required.", 401);
    }

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }

    const body = await request.json().catch(() => null);
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return errorJson(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid project update.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    await connectDB();
    const project = await Project.findById(id);
    if (!project) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }
    if (project.userId.toString() !== user.id && user.role !== "admin") {
      return errorJson("FORBIDDEN", "You do not own this project.", 403);
    }

    const { title, targetDurationSec, voiceId, narrationVolume } = parsed.data;
    if (
      title === undefined &&
      targetDurationSec === undefined &&
      voiceId === undefined &&
      narrationVolume === undefined
    ) {
      return errorJson(
        "VALIDATION_ERROR",
        "Provide at least one field to update.",
        400
      );
    }

    if (title !== undefined) project.title = title;
    if (targetDurationSec !== undefined)
      project.targetDurationSec = targetDurationSec;
    if (voiceId !== undefined) project.voiceId = voiceId;
    if (narrationVolume !== undefined)
      project.narrationVolume = narrationVolume;

    await project.save();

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
          narrationVolume: project.narrationVolume,
          generationMode: project.generationMode,
          updatedAt: project.updatedAt,
        },
      },
      200
    );
  } catch (err) {
    console.error("PATCH /api/projects/[id] error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to update project.", 500);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedDbUser();
    if (!user) {
      return errorJson("UNAUTHORIZED", "Authentication required.", 401);
    }

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }

    await connectDB();
    const project = await Project.findById(id);
    if (!project) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }
    if (project.userId.toString() !== user.id && user.role !== "admin") {
      return errorJson("FORBIDDEN", "You do not own this project.", 403);
    }

    // Collect S3/R2 keys from MediaAsset records, outputVideoKey, music, and scenes
    const assets = await MediaAsset.find({ projectId: project._id })
      .select("storageKey")
      .lean();
    const keys = new Set<string>(assets.map((a) => a.storageKey));
    if (project.outputVideoKey) {
      keys.add(project.outputVideoKey);
    }
    if (project.backgroundMusic?.storageKey) {
      keys.add(project.backgroundMusic.storageKey);
    }
    for (const scene of project.scenes ?? []) {
      if (scene.audioKey) keys.add(scene.audioKey);
      if (scene.visualKey) keys.add(scene.visualKey);
    }

    const s3Keys = Array.from(keys).filter((k) => !k.startsWith("/"));
    if (s3Keys.length > 0 && isStorageConfigured()) {
      try {
        await deleteObjects(s3Keys);
      } catch (storageErr) {
        console.warn(
          "R2/S3 cleanup warning during project delete:",
          storageErr
        );
      }
    }

    // Clean up local prototype/fallback assets & renders on disk
    const publicDir = path.resolve(process.cwd(), "public");
    await fs
      .rm(path.join(publicDir, "assets", id), { recursive: true, force: true })
      .catch(() => {});
    if (project.outputVideoKey?.startsWith("/renders/")) {
      const renderFile = path.basename(project.outputVideoKey);
      await fs
        .rm(path.join(publicDir, "renders", renderFile), { force: true })
        .catch(() => {});
    }

    await Promise.all([
      MediaAsset.deleteMany({ projectId: project._id }),
      GenerationJob.deleteMany({ projectId: project._id }),
      ScheduledPost.updateMany(
        { projectId: project._id, status: "scheduled" },
        { $set: { status: "cancelled" } }
      ),
      Project.deleteOne({ _id: project._id }),
    ]);

    return okJson({ deleted: true }, 200);
  } catch (err) {
    console.error("DELETE /api/projects/[id] error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to delete project.", 500);
  }
}
