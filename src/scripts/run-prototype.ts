import "dotenv/config";
import path from "node:path";
import fs from "node:fs/promises";
import { generateStoryboard } from "../providers/gemini.js";
import { generateSceneNarration } from "../providers/tts.js";
import { PollinationsVisualProvider } from "../providers/visual.js";
import { assembleVideoManifest } from "../timeline/assemble.js";
import { renderVideoInSandbox } from "../sandbox/render.js";

async function main() {
  const topic =
    process.argv[2] ||
    "3 AI habits that save content creators 10 hours every week";
  const projectId = `prototype-${Date.now()}`;
  const publicDir = path.resolve(process.cwd(), "public");
  const outputDir = path.resolve(process.cwd(), "output");

  console.log(`\n🚀 Starting prototype pipeline for topic:\n   "${topic}"\n`);

  // 1. Storyboard
  console.log("1/4 Generating script & storyboard with Gemini...");
  const storyboard = await generateStoryboard({
    topic,
    targetDurationSec: 40,
    aspectRatio: "9:16",
  });
  console.log(
    `   ✓ Title: "${storyboard.title}" (${storyboard.scenes.length} scenes)`
  );

  // 2 & 3. Narration + Visuals per scene
  console.log("2/4 Generating Edge TTS voiceovers (with word timings) & visuals...");
  const visualProvider = new PollinationsVisualProvider();

  const assets = await Promise.all(
    storyboard.scenes.map(async (scene) => {
      const [narration, visual] = await Promise.all([
        generateSceneNarration({
          projectId,
          sceneNumber: scene.sceneNumber,
          text: scene.narrationText,
          publicDir,
        }),
        visualProvider.generateSceneVisual({
          projectId,
          sceneNumber: scene.sceneNumber,
          prompt: scene.visualPrompt,
          width: 1080,
          height: 1920,
          publicDir,
        }),
      ]);

      console.log(
        `   ✓ Scene ${scene.sceneNumber}: ${(narration.durationMs / 1000).toFixed(2)}s audio, ${narration.words.length} word timings, visual saved`
      );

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

  // 4. Assemble manifest
  console.log("3/4 Assembling audio-first VideoManifest...");
  const manifest = assembleVideoManifest({
    projectId,
    storyboard,
    assets,
    width: 1080,
    height: 1920,
  });

  await fs.mkdir(outputDir, { recursive: true });
  const manifestPath = path.join(outputDir, `${projectId}.manifest.json`);
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`   ✓ Manifest written to ${manifestPath}`);

  // 5. Render in Remotion Sandbox
  console.log("4/4 Rendering 1080x1920 MP4 in Remotion sandbox...");
  const result = await renderVideoInSandbox({
    manifest,
    outputDir,
    publicDir,
  });

  console.log(`\n✅ Prototype video rendered successfully!`);
  console.log(`   File: ${result.outputPath}`);
  console.log(`   Duration: ${result.durationSec}s`);
  console.log(`   Render time: ${(result.renderTimeMs / 1000).toFixed(1)}s\n`);
}

main().catch((err) => {
  console.error("\n❌ Prototype pipeline failed:", err);
  process.exit(1);
});
