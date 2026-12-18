import mongoose from "mongoose";
import { connectDB } from "@/db/connect";
import { GenerationJob, Project } from "@/db/models";
import { getVerifiedDbUser } from "@/lib/auth";
import { okJson, errorJson } from "@/lib/api-response";
import { getSignedDownloadUrl, isStorageConfigured } from "@/lib/storage";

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
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }

    await connectDB();

    const project = await Project.findById(id)
      .select("userId status durationSec outputVideoKey")
      .lean();
    if (!project) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }
    if (project.userId.toString() !== user.id && user.role !== "admin") {
      return errorJson("FORBIDDEN", "You do not own this project.", 403);
    }

    const latestJob = await GenerationJob.findOne({ projectId: project._id })
      .sort({ createdAt: -1 })
      .lean();

    let videoUrl: string | null = null;
    if (project.outputVideoKey) {
      if (project.outputVideoKey.startsWith("/")) {
        videoUrl = project.outputVideoKey;
      } else if (isStorageConfigured()) {
        videoUrl = await getSignedDownloadUrl(project.outputVideoKey);
      }
    }

    return okJson(
      {
        projectStatus: project.status,
        durationSec: project.durationSec ?? null,
        videoUrl,
        job: latestJob
          ? {
              id: latestJob._id.toString(),
              status: latestJob.status,
              currentStep: latestJob.currentStep ?? null,
              errorMessage: latestJob.errorMessage ?? null,
              startedAt: latestJob.startedAt ?? null,
              completedAt: latestJob.completedAt ?? null,
            }
          : null,
      },
      200
    );
  } catch (err) {
    console.error("GET /api/projects/[id]/status error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to fetch job status.", 500);
  }
}
