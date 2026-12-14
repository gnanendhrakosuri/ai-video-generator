import path from "node:path";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { VideoManifest } from "../types/manifest.js";

const MAC_CHROME_PATH =
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function resolveBrowserExecutable(): string | undefined {
  if (process.env.REMOTION_BROWSER_EXECUTABLE) {
    return process.env.REMOTION_BROWSER_EXECUTABLE;
  }
  if (process.platform === "darwin" && existsSync(MAC_CHROME_PATH)) {
    return MAC_CHROME_PATH;
  }
  return undefined;
}

export interface RenderSandboxResult {
  outputPath: string;
  renderTimeMs: number;
  durationSec: number;
}

/**
 * Isolated Render Sandbox wrapper.
 * In the prototype this executes Remotion's headless Chromium + FFmpeg renderer locally;
 * in production this interface can dispatch to a Docker/Cloud Run/Modal/Lambda worker.
 */
export async function renderVideoInSandbox(params: {
  manifest: VideoManifest;
  outputDir: string;
  publicDir: string;
}): Promise<RenderSandboxResult> {
  const startedAt = Date.now();
  await fs.mkdir(params.outputDir, { recursive: true });

  const entryPoint = path.resolve(process.cwd(), "src/remotion/index.ts");
  const outputPath = path.join(params.outputDir, `${params.manifest.projectId}.mp4`);
  const browserExecutable = resolveBrowserExecutable();

  const serveUrl = await bundle({
    entryPoint,
    publicDir: params.publicDir,
  });

  const composition = await selectComposition({
    serveUrl,
    id: "InstagramReel",
    inputProps: params.manifest as unknown as Record<string, unknown>,
    browserExecutable,
    timeoutInMilliseconds: 60_000,
  });

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outputPath,
    inputProps: params.manifest as unknown as Record<string, unknown>,
    browserExecutable,
    timeoutInMilliseconds: 60_000,
  });

  return {
    outputPath,
    renderTimeMs: Date.now() - startedAt,
    durationSec: Number((composition.durationInFrames / composition.fps).toFixed(2)),
  };
}
