import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type GenerationJobType =
  | "full_generate"
  | "scene_regen"
  | "conversational_edit"
  | "render_only";

export type GenerationJobStatus = "queued" | "running" | "completed" | "failed";

export interface IGenerationJob extends Document {
  userId: Types.ObjectId;
  projectId: Types.ObjectId;
  inngestRunId?: string;
  jobType: GenerationJobType;
  targetSceneNumbers: number[];
  instruction?: string;
  status: GenerationJobStatus;
  currentStep?: string;
  errorMessage?: string;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const generationJobSchema = new Schema<IGenerationJob>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    inngestRunId: {
      type: String,
      index: true,
    },
    jobType: {
      type: String,
      enum: ["full_generate", "scene_regen", "conversational_edit", "render_only"],
      required: true,
    },
    targetSceneNumbers: {
      type: [Number],
      default: [],
    },
    instruction: {
      type: String,
    },
    status: {
      type: String,
      enum: ["queued", "running", "completed", "failed"],
      default: "queued",
    },
    currentStep: {
      type: String,
    },
    errorMessage: {
      type: String,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    collection: "generation_jobs",
    timestamps: true,
  }
);

generationJobSchema.index({ projectId: 1, createdAt: -1 });
generationJobSchema.index({ status: 1, createdAt: -1 });

export const GenerationJob: Model<IGenerationJob> =
  mongoose.models.GenerationJob ||
  mongoose.model<IGenerationJob>("GenerationJob", generationJobSchema);
