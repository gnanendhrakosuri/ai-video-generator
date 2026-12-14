import path from "node:path";
import { inngest } from "./client.js";
import { generateStoryboard } from "../providers/gemini.js";
import { generateSceneNarration } from "../providers/tts.js";
import { PollinationsVisualProvider } from "../providers/visual.js";
import { assembleVideoManifest } from "../timeline/assemble.js";
import { renderVideoInSandbox } from "../sandbox/render.js";

const visualProvider = new PollinationsVisualProvider();

export const generateVideoPrototype = inngest.createFunction(
  {
    id: "generate-video-prototype",
    retries: 2,
  },
  { event: "video/prototype.requested" },
  async ({ event, step }) => {
    const {
      projectId,
      topic,
      targetDurationSec = 45,
      aspectRatio = "9:16",
    } = event.data as {
      projectId: string;
      topic: string;
      targetDurationSec?: number;
      aspectRatio?: "9:16" | "16:9";
    };

    const width = aspectRatio === "9:16" ? 1080 : 1920;
    const height = aspectRatio === "9:16" ? 1920 : 1080;
    const publicDir = path.resolve(process.cwd(), "public");
    const outputDir = path.resolve(process.cwd(), "output");

    // Step 1: Generate Script & Storyboard via Gemini
    const storyboard = await step.run("generate-storyboard", async () => {
      return generateStoryboard({ topic, targetDurationSec, aspectRatio });
    });

    // Step 2 & 3: Generate Narration (with word timestamps) + Visuals per scene in parallel
    const sceneAssets = await Promise.all(
      storyboard.scenes.map(async (scene) => {
        const [narration, visual] = await Promise.all([
          step.run(`tts-scene-${scene.sceneNumber}`, async () => {
            return generateSceneNarration({
              projectId,
              sceneNumber: scene.sceneNumber,
              text: scene.narrationText,
              publicDir,
            });
          }),
          step.run(`visual-scene-${scene.sceneNumber}`, async () => {
            return visualProvider.generateSceneVisual({
              projectId,
              sceneNumber: scene.sceneNumber,
              prompt: scene.visualPrompt,
              width,
              height,
              publicDir,
            });
          }),
        ]);

        return {
          sceneNumber: scene.sceneNumber,
          narration: {
            publicPath: narration.publicPath,
            durationMs: narration.durationMs,
            words: narration.words,
          },
          visual: {
            type: visual.type,
            publicPath: visual.publicPath,
          },
        };
      })
    );

    // Step 4: Assemble Audio-First VideoManifest
    const manifest = await step.run("assemble-manifest", async () => {
      return assembleVideoManifest({
        projectId,
        storyboard,
        assets: sceneAssets,
        width,
        height,
      });
    });

    // Step 5: Render MP4 inside Remotion Sandbox
    const renderResult = await step.run("render-video-sandbox", async () => {
      return renderVideoInSandbox({
        manifest,
        outputDir,
        publicDir,
      });
    });

    return {
      projectId,
      title: storyboard.title,
      sceneCount: manifest.scenes.length,
      durationSec: renderResult.durationSec,
      renderTimeMs: renderResult.renderTimeMs,
      outputPath: renderResult.outputPath,
    };
  }
);
