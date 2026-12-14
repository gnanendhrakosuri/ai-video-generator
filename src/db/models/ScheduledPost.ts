import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { SocialPlatform } from "./SocialAccount";

export type ScheduledPostStatus =
  | "scheduled"
  | "publishing"
  | "published"
  | "failed"
  | "cancelled";

export interface IScheduledPost extends Document {
  userId: Types.ObjectId;
  projectId: Types.ObjectId;
  socialAccountId: Types.ObjectId;
  platform: SocialPlatform;
  caption: string;
  hashtags: string[];
  scheduledFor: Date;
  inngestEventId?: string;
  status: ScheduledPostStatus;
  externalPostId?: string;
  errorMessage?: string;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const scheduledPostSchema = new Schema<IScheduledPost>(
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
    socialAccountId: {
      type: Schema.Types.ObjectId,
      ref: "SocialAccount",
      required: true,
    },
    platform: {
      type: String,
      enum: ["instagram", "youtube"],
      required: true,
    },
    caption: {
      type: String,
      default: "",
    },
    hashtags: {
      type: [String],
      default: [],
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    inngestEventId: {
      type: String,
    },
    status: {
      type: String,
      enum: ["scheduled", "publishing", "published", "failed", "cancelled"],
      default: "scheduled",
    },
    externalPostId: {
      type: String,
    },
    errorMessage: {
      type: String,
    },
    publishedAt: {
      type: Date,
    },
  },
  {
    collection: "scheduled_posts",
    timestamps: true,
  }
);

scheduledPostSchema.index({ userId: 1, scheduledFor: 1 });
scheduledPostSchema.index({ status: 1, scheduledFor: 1 });

export const ScheduledPost: Model<IScheduledPost> =
  mongoose.models.ScheduledPost ||
  mongoose.model<IScheduledPost>("ScheduledPost", scheduledPostSchema);
