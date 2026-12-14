import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type AiUsageUnitType =
  | "tokens"
  | "characters"
  | "images"
  | "seconds"
  | "renders";

export type AiUsageStatus = "success" | "error";

export interface IAiUsageLog extends Document {
  userId: Types.ObjectId;
  projectId: Types.ObjectId;
  jobId?: Types.ObjectId;
  provider: string;
  operation: string;
  unitType: AiUsageUnitType;
  units: number;
  estimatedCostUsd: number;
  latencyMs?: number;
  status: AiUsageStatus;
  createdAt: Date;
  updatedAt: Date;
}

const aiUsageLogSchema = new Schema<IAiUsageLog>(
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
    },
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "GenerationJob",
    },
    provider: {
      type: String,
      required: true,
    },
    operation: {
      type: String,
      required: true,
    },
    unitType: {
      type: String,
      enum: ["tokens", "characters", "images", "seconds", "renders"],
      required: true,
    },
    units: {
      type: Number,
      required: true,
    },
    estimatedCostUsd: {
      type: Number,
      required: true,
      default: 0,
    },
    latencyMs: {
      type: Number,
    },
    status: {
      type: String,
      enum: ["success", "error"],
      default: "success",
    },
  },
  {
    collection: "ai_usage_logs",
    timestamps: true,
  }
);

aiUsageLogSchema.index({ createdAt: -1, provider: 1 });
aiUsageLogSchema.index({ userId: 1, createdAt: -1 });

export const AiUsageLog: Model<IAiUsageLog> =
  mongoose.models.AiUsageLog ||
  mongoose.model<IAiUsageLog>("AiUsageLog", aiUsageLogSchema);
