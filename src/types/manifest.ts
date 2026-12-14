import { z } from "zod";

export const TransitionTypeSchema = z.enum(["fade", "slide", "wipe", "none"]);
export type TransitionType = z.infer<typeof TransitionTypeSchema>;

export const MotionTypeSchema = z.enum([
  "ken-burns-in",
  "ken-burns-out",
  "pan-left",
  "static",
]);
export type MotionType = z.infer<typeof MotionTypeSchema>;

export const StoryboardSceneSchema = z.object({
  sceneNumber: z.number().int().positive(),
  targetDurationSec: z.number().positive(),
  narrationText: z.string().min(1),
  visualDescription: z.string().min(1),
  visualPrompt: z.string().min(1),
  onScreenText: z.string().optional().default(""),
  transition: TransitionTypeSchema.default("fade"),
  motion: MotionTypeSchema.default("ken-burns-in"),
});

export const StoryboardSchema = z.object({
  title: z.string().min(1),
  hook: z.string().min(1),
  scenes: z.array(StoryboardSceneSchema).min(3).max(10),
});

export type StoryboardScene = z.infer<typeof StoryboardSceneSchema>;
export type Storyboard = z.infer<typeof StoryboardSchema>;

export interface WordTiming {
  word: string;
  startMs: number;
  endMs: number;
}

export interface SceneNode {
  id: string;
  index: number;
  durationInFrames: number;
  narration: {
    /** Relative path under Remotion's public/ directory (used with staticFile) */
    publicPath: string;
    durationMs: number;
    words: WordTiming[];
  };
  visual: {
    type: "image" | "video";
    /** Relative path under Remotion's public/ directory (used with staticFile) */
    publicPath: string;
    motion: MotionType;
  };
  onScreenTitle?: string;
  transitionIn: {
    type: TransitionType;
    durationInFrames: number;
  };
}

export interface VideoManifest {
  projectId: string;
  title: string;
  fps: number;
  width: number;
  height: number;
  scenes: SceneNode[];
}
