import mongoose from "mongoose";
import { connectDB } from "@/db/connect";
import { GenerationJob, Project } from "@/db/models";
import { getVerifiedDbUser } from "@/lib/auth";
import { okJson, errorJson } from "@/lib/api-response";
import { inngest } from "@/inngest/client";

export async function POST(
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

    const project = await Project.findById(id).select("userId status").lean();
    if (!project) {
      return errorJson("NOT_FOUND", "Project not found.", 404);
    }
    if (project.userId.toString() !== user.id && user.role !== "admin") {
      return errorJson("FORBIDDEN", "You do not own this project.", 403);
    }

    // Atomically acquire the "processing" lock to prevent duplicate concurrent jobs
    const locked = await Project.findOneAndUpdate(
      { _id: id, status: { $ne: "processing" } },
      { $set: { status: "processing" } },
      { new: true }
    );
    if (!locked) {
      return errorJson(
        "JOB_IN_PROGRESS",
        "Video generation is already in progress for this project.",
        409
      );
    }

    const job = await GenerationJob.create({
      userId: user.id,
      projectId: locked._id,
      jobType: "full_generate",
      status: "queued",
      currentStep: "queued",
    });

    try {
      const sent = await inngest.send({
        name: "video/project.generate",
        data: {
          projectId: locked._id.toString(),
          jobId: job._id.toString(),
          userId: user.id,
        },
      });
      if (sent.ids?.[0]) {
        job.inngestRunId = sent.ids[0];
        await job.save();
      }
    } catch (inngestErr) {
      job.status = "failed";
      job.errorMessage =
        inngestErr instanceof Error
          ? inngestErr.message
          : "Failed to queue generation job.";
      await job.save();
      await Project.findByIdAndUpdate(locked._id, {
        $set: { status: "failed" },
      });
      return errorJson(
        "QUEUE_ERROR",
        "Unable to queue video generation job. Ensure Inngest dev server is running.",
        500
      );
    }

    return okJson(
      {
        jobId: job._id.toString(),
        status: job.status,
      },
      202
    );
  } catch (err) {
    console.error("POST /api/projects/[id]/generate error:", err);
    return errorJson("INTERNAL_ERROR", "Unable to start generation.", 500);
  }
}
