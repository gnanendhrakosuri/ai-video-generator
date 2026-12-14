import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type MediaAssetKind = "audio" | "image" | "video" | "music" | "render";

export interface IMediaAsset extends Document {
  userId: Types.ObjectId;
  projectId: Types.ObjectId;
  sceneNumber?: number;
  kind: MediaAssetKind;
  storageKey: string;
  mimeType: string;
  bytes: number;
  provider?: string;
  createdAt: Date;
  updatedAt: Date;
}

const mediaAssetSchema = new Schema<IMediaAsset>(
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
    sceneNumber: {
      type: Number,
    },
    kind: {
      type: String,
      enum: ["audio", "image", "video", "music", "render"],
      required: true,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    bytes: {
      type: Number,
      required: true,
    },
    provider: {
      type: String,
    },
  },
  {
    collection: "media_assets",
    timestamps: true,
  }
);

export const MediaAsset: Model<IMediaAsset> =
  mongoose.models.MediaAsset ||
  mongoose.model<IMediaAsset>("MediaAsset", mediaAssetSchema);
