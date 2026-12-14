import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type SocialPlatform = "instagram" | "youtube";

export interface ISocialAccount extends Document {
  userId: Types.ObjectId;
  platform: SocialPlatform;
  externalAccountId: string;
  accountHandle: string;
  encryptedAccessToken: string;
  encryptedRefreshToken?: string;
  tokenExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const socialAccountSchema = new Schema<ISocialAccount>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    platform: {
      type: String,
      enum: ["instagram", "youtube"],
      required: true,
    },
    externalAccountId: {
      type: String,
      required: true,
    },
    accountHandle: {
      type: String,
      required: true,
    },
    encryptedAccessToken: {
      type: String,
      required: true,
      select: false,
    },
    encryptedRefreshToken: {
      type: String,
      select: false,
    },
    tokenExpiresAt: {
      type: Date,
    },
  },
  {
    collection: "social_accounts",
    timestamps: true,
  }
);

socialAccountSchema.index(
  { userId: 1, platform: 1, externalAccountId: 1 },
  { unique: true }
);

export const SocialAccount: Model<ISocialAccount> =
  mongoose.models.SocialAccount ||
  mongoose.model<ISocialAccount>("SocialAccount", socialAccountSchema);
