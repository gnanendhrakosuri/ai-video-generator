import { SceneNode, Storyboard, VideoManifest, WordTiming } from "../types/manifest.js";

export interface SceneAssetBundle {
  sceneNumber: number;
  narration: {
    publicPath: string;
    durationMs: number;
    words: WordTiming[];
  };
  visual: {
    type: "image" | "video";
    publicPath: string;
  };
}

const FPS = 30;
const TRANSITION_FRAMES = 15; // 0.5s
const TAIL_PADDING_MS = 350; // small breathing room after each spoken sentence

export function assembleVideoManifest(params: {
  projectId: string;
  storyboard: Storyboard;
  assets: SceneAssetBundle[];
  width?: number;
  height?: number;
}): VideoManifest {
  const assetMap = new Map(params.assets.map((a) => [a.sceneNumber, a]));

  const scenes: SceneNode[] = params.storyboard.scenes.map((scene, index) => {
    const asset = assetMap.get(scene.sceneNumber);
    if (!asset) {
      throw new Error(`Missing assets for scene ${scene.sceneNumber}`);
    }

    const hasTransitionIn = index > 0 && scene.transition !== "none";
    const transitionInFrames = hasTransitionIn ? TRANSITION_FRAMES : 0;

    // Look ahead to next scene's transition so overlapping frames don't cut off narration
    const nextScene = params.storyboard.scenes[index + 1];
    const nextTransitionOverlapFrames =
      nextScene && nextScene.transition !== "none" ? TRANSITION_FRAMES : 0;

    const spokenPlusPaddingFrames = Math.ceil(
      ((asset.narration.durationMs + TAIL_PADDING_MS) / 1000) * FPS
    );

    const durationInFrames =
      transitionInFrames + spokenPlusPaddingFrames + nextTransitionOverlapFrames;

    return {
      id: `scene-${scene.sceneNumber}`,
      index,
      durationInFrames,
      narration: asset.narration,
      visual: {
        type: asset.visual.type,
        publicPath: asset.visual.publicPath,
        motion: scene.motion,
      },
      onScreenTitle: scene.onScreenText || undefined,
      transitionIn: {
        type: index === 0 ? "none" : scene.transition,
        durationInFrames: transitionInFrames,
      },
    };
  });

  return {
    projectId: params.projectId,
    title: params.storyboard.title,
    fps: FPS,
    width: params.width ?? 1080,
    height: params.height ?? 1920,
    scenes,
  };
}
