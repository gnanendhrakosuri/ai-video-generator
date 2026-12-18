import fs from "node:fs/promises";
import path from "node:path";
import { inngest } from "./client";
import { connectDB } from "@/db/connect";
import { GenerationJob, MediaAsset, Project } from "@/db/models";
import { generateStoryboard } from "@/providers/gemini";
import { generateSceneNarration } from "@/providers/tts";
import { PollinationsVisualProvider } from "@/providers/visual";
import { assembleVideoManifest } from "@/timeline/assemble";
import { renderVideoInSandbox } from "@/sandbox/render";
import {
  buildProjectAssetKey,
  isStorageConfigured,
  uploadBuffer,
} from "@/lib/storage";

const visualProvider = new PollinationsVisualProvider();

export const generateProjectVideo = inngest.createFunction(
  {
    id: "generate-project-video",
    retries: 2,
    onFailure: async ({ event, error }) => {
      const data = event.data.event.data as {
        projectId?: string;
        jobId?: string;
      };
      await connectDB();
      if (data.jobId) {
        await GenerationJob.findByIdAndUpdate(data.jobId, {
          $set: {
            status: "failed",
            errorMessage: error.message || "Video generation failed.",
            completedAt: new Date(),
          },
        });
      }
      if (data.projectId) {
        await Project.findByIdAndUpdate(data.projectId, {
          $set: { status: "failed" },
        });
      }
    },
  },
  { event: "video/project.generate" },
  async ({ event, step }) => {
    const { projectId, jobId, userId } = event.data as {
      projectId: string;
      jobId: string;
      userId: string;
    };

    const publicDir = path.resolve(process.cwd(), "public");
    const outputDir = path.resolve(process.cwd(), "public", "renders");
    const useS3 = isStorageConfigured();

    // Step 1: Mark job running & project processing
    const projectInput = await step.run("mark-running", async () => {
      await connectDB();
      const project = await Project.findById(projectId).lean();
      if (!project) {
        throw new Error("Project not found.");
      }
      await Promise.all([
        GenerationJob.findByIdAndUpdate(jobId, {
          $set: {
            status: "running",
            startedAt: new Date(),
            currentStep: "generate-storyboard",
          },
        }),
        Project.findByIdAndUpdate(projectId, {
          $set: { status: "processing" },
        }),
      ]);

      return {
        topic: project.topic,
        title: project.title,
        targetDurationSec: project.targetDurationSec,
        aspectRatio: project.aspectRatio,
        voiceId: project.voiceId,
      };
    });

    const width = projectInput.aspectRatio === "9:16" ? 1080 : 1920;
    const height = projectInput.aspectRatio === "9:16" ? 1920 : 1080;

    // Step 2: Generate Storyboard via Gemini
    const storyboard = await step.run("generate-storyboard", async () => {
      const sb = await generateStoryboard({
        topic: projectInput.topic,
        targetDurationSec: projectInput.targetDurationSec,
        aspectRatio: projectInput.aspectRatio,
      });

      await connectDB();
      await Promise.all([
        Project.findByIdAndUpdate(projectId, {
          $set: {
            scenes: sb.scenes.map((s) => ({
              sceneNumber: s.sceneNumber,
              targetDurationSec: s.targetDurationSec,
              narrationText: s.narrationText,
              visualDescription: s.visualDescription,
              visualPrompt: s.visualPrompt,
              onScreenText: s.onScreenText,
              motion: s.motion,
              transition: s.transition,
            })),
          },
        }),
        GenerationJob.findByIdAndUpdate(jobId, {
          $set: { currentStep: "generating-scene-assets" },
        }),
      ]);

      return sb;
    });

    // Step 3: Parallel Fan-Out per Scene (TTS + Visuals)
    const sceneAssets = await Promise.all(
      storyboard.scenes.map(async (scene) => {
        const [narration, visual] = await Promise.all([
          step.run(`tts-scene-${scene.sceneNumber}`, async () => {
            const res = await generateSceneNarration({
              projectId,
              sceneNumber: scene.sceneNumber,
              text: scene.narrationText,
              publicDir,
              voice: projectInput.voiceId,
            });

            let storageKey = res.publicPath;
            if (useS3) {
              const buf = await fs.readFile(res.absolutePath);
              const key = buildProjectAssetKey(
                projectId,
                "audio",
                `scene-${scene.sceneNumber}.mp3`
              );
              const uploaded = await uploadBuffer(key, buf, "audio/mpeg");
              storageKey = uploaded.key;
              await connectDB();
              await MediaAsset.findOneAndUpdate(
                { storageKey: uploaded.key },
                {
                  $set: {
                    userId,
                    projectId,
                    sceneNumber: scene.sceneNumber,
                    kind: "audio",
                    storageKey: uploaded.key,
                    mimeType: "audio/mpeg",
                    bytes: uploaded.bytes,
                    provider: "edge-tts",
                  },
                },
                { upsert: true }
              );
            }

            return {
              publicPath: res.publicPath,
              storageKey,
              durationMs: res.durationMs,
              words: res.words,
            };
          }),
          step.run(`visual-scene-${scene.sceneNumber}`, async () => {
            const res = await visualProvider.generateSceneVisual({
              projectId,
              sceneNumber: scene.sceneNumber,
              prompt: scene.visualPrompt,
              width,
              height,
              publicDir,
            });

            let storageKey = res.publicPath;
            if (useS3) {
              const buf = await fs.readFile(res.absolutePath);
              const ext = path.extname(res.absolutePath).replace(".", "") || "jpg";
              const mimeType = ext === "png" ? "image/png" : "image/jpeg";
              const key = buildProjectAssetKey(
                projectId,
                "image",
                `scene-${scene.sceneNumber}.${ext}`
              );
              const uploaded = await uploadBuffer(key, buf, mimeType);
              storageKey = uploaded.key;
              await connectDB();
              await MediaAsset.findOneAndUpdate(
                { storageKey: uploaded.key },
                {
                  $set: {
                    userId,
                    projectId,
                    sceneNumber: scene.sceneNumber,
                    kind: "image",
                    storageKey: uploaded.key,
                    mimeType,
                    bytes: uploaded.bytes,
                    provider: "wikimedia-picsum",
                  },
                },
                { upsert: true }
              );
            }

            return {
              type: res.type,
              publicPath: res.publicPath,
              storageKey,
            };
          }),
        ]);

        return {
          sceneNumber: scene.sceneNumber,
          narration,
          visual,
        };
      })
    );

    // Step 4: Assemble Audio-First VideoManifest
    const manifest = await step.run("assemble-manifest", async () => {
      await connectDB();
      await GenerationJob.findByIdAndUpdate(jobId, {
        $set: { currentStep: "assemble-manifest" },
      });

      const assembled = assembleVideoManifest({
        projectId,
        storyboard,
        assets: sceneAssets.map((a) => ({
          sceneNumber: a.sceneNumber,
          narration: {
            publicPath: a.narration.publicPath,
            durationMs: a.narration.durationMs,
            words: a.narration.words,
          },
          visual: {
            type: a.visual.type,
            publicPath: a.visual.publicPath,
          },
        })),
        width,
        height,
      });

      const assetByScene = new Map(sceneAssets.map((a) => [a.sceneNumber, a]));
      const totalFrames = assembled.scenes.reduce(
        (sum, s, idx) =>
          sum + s.durationInFrames - (idx > 0 ? s.transitionIn.durationInFrames : 0),
        0
      );
      await Project.findByIdAndUpdate(projectId, {
        $set: {
          manifest: assembled,
          durationSec: Math.round(totalFrames / assembled.fps),
          scenes: storyboard.scenes.map((s) => {
            const asset = assetByScene.get(s.sceneNumber);
            return {
              sceneNumber: s.sceneNumber,
              targetDurationSec: s.targetDurationSec,
              narrationText: s.narrationText,
              visualDescription: s.visualDescription,
              visualPrompt: s.visualPrompt,
              onScreenText: s.onScreenText,
              motion: s.motion,
              transition: s.transition,
              audioKey: asset?.narration.storageKey,
              audioDurationMs: asset?.narration.durationMs,
              wordTimings: asset?.narration.words ?? [],
              visualType: asset?.visual.type,
              visualKey: asset?.visual.storageKey,
            };
          }),
        },
      });

      return assembled;
    });

    // Step 5: Render MP4 inside Remotion Sandbox
    const outputResult = await step.run("render-in-sandbox", async () => {
      await connectDB();
      await GenerationJob.findByIdAndUpdate(jobId, {
        $set: { currentStep: "render-in-sandbox" },
      });

      await fs.mkdir(outputDir, { recursive: true });
      const rendered = await renderVideoInSandbox({
        manifest,
        outputDir,
        publicDir,
      });

      let outputVideoKey = `/renders/${path.basename(rendered.outputPath)}`;
      if (useS3) {
        const mp4Buf = await fs.readFile(rendered.outputPath);
        const key = buildProjectAssetKey(projectId, "render", "final.mp4");
        const uploaded = await uploadBuffer(key, mp4Buf, "video/mp4");
        outputVideoKey = uploaded.key;
        await MediaAsset.findOneAndUpdate(
          { storageKey: uploaded.key },
          {
            $set: {
              userId,
              projectId,
              kind: "render",
              storageKey: uploaded.key,
              mimeType: "video/mp4",
              bytes: uploaded.bytes,
              provider: "remotion",
            },
          },
          { upsert: true }
        );

        // Remove temporary local assets and MP4 once persisted to S3/R2
        await Promise.all([
          fs
            .rm(path.join(publicDir, "assets", projectId), {
              recursive: true,
              force: true,
            })
            .catch(() => {}),
          fs.rm(rendered.outputPath, { force: true }).catch(() => {}),
        ]);
      }

      await Promise.all([
        Project.findByIdAndUpdate(projectId, {
          $set: {
            outputVideoKey,
            status: "completed",
          },
        }),
        GenerationJob.findByIdAndUpdate(jobId, {
          $set: {
            status: "completed",
            currentStep: "completed",
            completedAt: new Date(),
          },
        }),
      ]);

      return {
        outputVideoKey,
        durationSec: rendered.durationSec,
      };
    });

    return {
      projectId,
      jobId,
      outputVideoKey: outputResult.outputVideoKey,
    };
  }
);
