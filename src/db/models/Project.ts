import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { VideoManifest } from "@/types/manifest";

export type AspectRatio = "9:16" | "16:9";
export type GenerationMode = "standard" | "premium";
export type ProjectLanguage = "en-IN" | "te-IN";
export type ProjectStatus = "draft" | "processing" | "completed" | "failed";
export type SceneMotion = "ken-burns-in" | "ken-burns-out" | "pan-left" | "static";
export type SceneTransition = "fade" | "slide" | "wipe" | "none";
export type SceneVisualType = "image" | "video";

export interface IWordTiming {
  word: string;
  startMs: number;
  endMs: number;
}

export interface ISceneSubdoc {
  sceneNumber: number;
  targetDurationSec?: number;
  narrationText: string;
  visualDescription?: string;
  visualPrompt: string;
  onScreenText?: string;
  motion?: SceneMotion;
  transition?: SceneTransition;
  audioKey?: string;
  audioDurationMs?: number;
  wordTimings?: IWordTiming[];
  visualType?: SceneVisualType;
  visualKey?: string;
}

export interface IProject extends Document {
  userId: Types.ObjectId;
  title: string;
  topic: string;
  ideaMetadata?: {
    hook?: string;
    angle?: string;
    suggestedTitles?: string[];
  };
  targetDurationSec: number;
  aspectRatio: AspectRatio;
  generationMode: GenerationMode;
  language: ProjectLanguage;
  voiceId: string;
  narrationVolume: number;
  backgroundMusic?: {
    storageKey?: string;
    volume?: number;
  };
  status: ProjectStatus;
  scenes: ISceneSubdoc[];
  manifest?: VideoManifest;
  outputVideoKey?: string;
  durationSec?: number;
  createdAt: Date;
  updatedAt: Date;
}

const wordTimingSchema = new Schema<IWordTiming>(
  {
    word: { type: String, required: true },
    startMs: { type: Number, required: true },
    endMs: { type: Number, required: true },
  },
  { _id: false }
);

const sceneSubdocSchema = new Schema<ISceneSubdoc>(
  {
    sceneNumber: { type: Number, required: true },
    targetDurationSec: { type: Number },
    narrationText: { type: String, required: true },
    visualDescription: { type: String },
    visualPrompt: { type: String, required: true },
    onScreenText: { type: String },
    motion: {
      type: String,
      enum: ["ken-burns-in", "ken-burns-out", "pan-left", "static"],
      default: "ken-burns-in",
    },
    transition: {
      type: String,
      enum: ["fade", "slide", "wipe", "none"],
      default: "fade",
    },
    audioKey: { type: String },
    audioDurationMs: { type: Number },
    wordTimings: { type: [wordTimingSchema], default: [] },
    visualType: {
      type: String,
      enum: ["image", "video"],
    },
    visualKey: { type: String },
  },
  { _id: false }
);

const projectSchema = new Schema<IProject>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      default: "Untitled Video",
      trim: true,
    },
    topic: {
      type: String,
      required: true,
    },
    ideaMetadata: {
      hook: { type: String },
      angle: { type: String },
      suggestedTitles: { type: [String], default: undefined },
    },
    targetDurationSec: {
      type: Number,
      required: true,
      default: 60,
      min: 15,
      max: 300,
    },
    aspectRatio: {
      type: String,
      enum: ["9:16", "16:9"],
      default: "9:16",
    },
    generationMode: {
      type: String,
      enum: ["standard", "premium"],
      default: "standard",
    },
    language: {
      type: String,
      enum: ["en-IN", "te-IN"],
      default: "en-IN",
    },
    voiceId: {
      type: String,
      default: "en-IN-NeerjaExpressiveNeural",
    },
    narrationVolume: {
      type: Number,
      default: 0.65,
      min: 0,
      max: 1,
    },
    backgroundMusic: {
      storageKey: { type: String },
      volume: { type: Number, default: 0.12, min: 0, max: 1 },
    },
    status: {
      type: String,
      enum: ["draft", "processing", "completed", "failed"],
      default: "draft",
    },
    scenes: {
      type: [sceneSubdocSchema],
      default: [],
    },
    manifest: {
      type: Schema.Types.Mixed,
    },
    outputVideoKey: {
      type: String,
    },
    durationSec: {
      type: Number,
    },
  },
  {
    collection: "projects",
    timestamps: true,
  }
);

projectSchema.index({ userId: 1, updatedAt: -1 });
projectSchema.index({ status: 1, createdAt: -1 });

export const Project: Model<IProject> =
  mongoose.models.Project || mongoose.model<IProject>("Project", projectSchema);
