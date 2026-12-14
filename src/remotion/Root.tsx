import React from "react";
import { Composition } from "remotion";
import { VideoManifest } from "../types/manifest";
import { InstagramReel } from "./InstagramReel";

export function calculateManifestDurationInFrames(manifest: VideoManifest): number {
  if (!manifest.scenes.length) return 30;
  let total = 0;
  for (let i = 0; i < manifest.scenes.length; i++) {
    const scene = manifest.scenes[i];
    total += scene.durationInFrames;
    if (
      i > 0 &&
      scene.transitionIn.type !== "none" &&
      scene.transitionIn.durationInFrames > 0
    ) {
      total -= scene.transitionIn.durationInFrames;
    }
  }
  return Math.max(30, total);
}

const defaultManifest: VideoManifest = {
  projectId: "demo",
  title: "Demo Reel",
  fps: 30,
  width: 1080,
  height: 1920,
  scenes: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="InstagramReel"
      component={InstagramReel as unknown as React.FC<Record<string, unknown>>}
      durationInFrames={300}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultManifest as unknown as Record<string, unknown>}
      calculateMetadata={({ props }) => {
        const manifest = props as unknown as VideoManifest;
        return {
          fps: manifest.fps || 30,
          width: manifest.width || 1080,
          height: manifest.height || 1920,
          durationInFrames: calculateManifestDurationInFrames(manifest),
        };
      }}
    />
  );
};
