import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SceneNode } from "../types/manifest";
import { Subtitles } from "./Subtitles";

export const SceneView: React.FC<{
  scene: SceneNode;
  audioDelayFrames: number;
}> = ({ scene, audioDelayFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = interpolate(frame, [0, scene.durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  let scale = 1;
  let translateX = 0;

  if (scene.visual.motion === "ken-burns-in") {
    scale = interpolate(progress, [0, 1], [1.0, 1.12]);
  } else if (scene.visual.motion === "ken-burns-out") {
    scale = interpolate(progress, [0, 1], [1.12, 1.0]);
  } else if (scene.visual.motion === "pan-left") {
    scale = 1.1;
    translateX = interpolate(progress, [0, 1], [24, -24]);
  }

  const titlePop = spring({
    frame: Math.max(0, frame - audioDelayFrames),
    fps,
    config: { damping: 14, stiffness: 140 },
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#09090b", overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          transform: `scale(${scale}) translateX(${translateX}px)`,
        }}
      >
        {scene.visual.type === "video" ? (
          <OffthreadVideo
            muted
            src={staticFile(scene.visual.publicPath)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        ) : (
          <Img
            src={staticFile(scene.visual.publicPath)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        )}
      </AbsoluteFill>

      {/* Top & bottom gradient scrims for crisp mobile text contrast */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.1) 60%, rgba(0,0,0,0.72) 100%)",
        }}
      />

      {/* Scene Title Pill */}
      {scene.onScreenTitle ? (
        <div
          style={{
            position: "absolute",
            top: 170,
            left: 56,
            right: 56,
            display: "flex",
            justifyContent: "center",
            opacity: titlePop,
            transform: `translateY(${interpolate(titlePop, [0, 1], [20, 0])}px)`,
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(15, 23, 42, 0.78)",
              backdropFilter: "blur(8px)",
              border: "2px solid rgba(255, 214, 10, 0.85)",
              borderRadius: 18,
              padding: "14px 28px",
              color: "#FFFFFF",
              fontFamily:
                "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
              fontSize: 40,
              fontWeight: 800,
              letterSpacing: "0.02em",
              textTransform: "uppercase",
              textAlign: "center",
              boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
            }}
          >
            {scene.onScreenTitle}
          </div>
        </div>
      ) : null}

      {/* Synchronized Word-Highlighted Subtitles */}
      <Subtitles
        words={scene.narration.words}
        audioDelayFrames={audioDelayFrames}
      />

      {/* Scene Narration Audio */}
      <Sequence from={audioDelayFrames}>
        <Audio src={staticFile(scene.narration.publicPath)} volume={0.65} />
      </Sequence>
    </AbsoluteFill>
  );
};
