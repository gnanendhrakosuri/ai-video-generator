import React from "react";
import { AbsoluteFill } from "remotion";
import { TransitionPresentation, TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { TransitionType, VideoManifest } from "../types/manifest";
import { SceneView } from "./SceneView";

function getPresentation(
  type: TransitionType
): TransitionPresentation<Record<string, unknown>> {
  switch (type) {
    case "slide":
      return slide({ direction: "from-right" }) as unknown as TransitionPresentation<
        Record<string, unknown>
      >;
    case "wipe":
      return wipe({ direction: "from-left" }) as unknown as TransitionPresentation<
        Record<string, unknown>
      >;
    case "fade":
    default:
      return fade() as unknown as TransitionPresentation<Record<string, unknown>>;
  }
}

export const InstagramReel: React.FC<VideoManifest> = ({ scenes }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <TransitionSeries>
        {scenes.map((scene, index) => {
          const hasTransition =
            index > 0 &&
            scene.transitionIn.type !== "none" &&
            scene.transitionIn.durationInFrames > 0;

          const audioDelayFrames = hasTransition
            ? scene.transitionIn.durationInFrames
            : 0;

          return (
            <React.Fragment key={scene.id}>
              {hasTransition ? (
                <TransitionSeries.Transition
                  presentation={getPresentation(scene.transitionIn.type)}
                  timing={linearTiming({
                    durationInFrames: scene.transitionIn.durationInFrames,
                  })}
                />
              ) : null}
              <TransitionSeries.Sequence durationInFrames={scene.durationInFrames}>
                <SceneView
                  scene={scene}
                  audioDelayFrames={audioDelayFrames}
                />
              </TransitionSeries.Sequence>
            </React.Fragment>
          );
        })}
      </TransitionSeries>
    </AbsoluteFill>
  );
};
