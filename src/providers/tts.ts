import fs from "node:fs/promises";
import path from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { WordTiming } from "../types/manifest.js";

export interface NarrationResult {
  publicPath: string;
  absolutePath: string;
  durationMs: number;
  words: WordTiming[];
}

interface EdgeMetadataPayload {
  Metadata?: Array<{
    Type?: string;
    Data?: {
      Offset?: number; // in 100-nanosecond ticks
      Duration?: number; // in 100-nanosecond ticks
      text?: {
        Text?: string;
      };
    };
  }>;
}

export const VOICE_PRESETS = {
  englishFemale: "en-IN-NeerjaExpressiveNeural",
  englishMale: "en-GB-RyanNeural",
  teluguFemale: "te-IN-ShrutiNeural",
  teluguMale: "te-IN-MohanNeural",
} as const;

export async function generateSceneNarration(params: {
  projectId: string;
  sceneNumber: number;
  text: string;
  publicDir: string;
  voice?: string;
}): Promise<NarrationResult> {
  const voice =
    params.voice || process.env.EDGE_TTS_VOICE || VOICE_PRESETS.englishFemale;
  const sceneDirRel = path.join("assets", params.projectId, `scene-${params.sceneNumber}`);
  const sceneDirAbs = path.join(params.publicDir, sceneDirRel);
  await fs.mkdir(sceneDirAbs, { recursive: true });

  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, {
    wordBoundaryEnabled: true,
    sentenceBoundaryEnabled: false,
  });

  let audioFilePath: string;
  let metadataFilePath: string | null;
  try {
    const result = await tts.toFile(sceneDirAbs, params.text);
    audioFilePath = result.audioFilePath;
    metadataFilePath = result.metadataFilePath;
  } finally {
    tts.close();
  }

  const audioStat = await fs.stat(audioFilePath);
  if (audioStat.size === 0) {
    throw new Error(`Edge TTS produced empty audio for scene ${params.sceneNumber}`);
  }

  const words: WordTiming[] = [];
  if (metadataFilePath) {
    const rawMeta = await fs.readFile(metadataFilePath, "utf8");
    const parsed = JSON.parse(rawMeta) as EdgeMetadataPayload;
    for (const item of parsed.Metadata ?? []) {
      if (item.Type === "WordBoundary" && item.Data?.text?.Text) {
        const startMs = Math.round((item.Data.Offset ?? 0) / 10_000);
        const durMs = Math.round((item.Data.Duration ?? 0) / 10_000);
        words.push({
          word: item.Data.text.Text,
          startMs,
          endMs: startMs + durMs,
        });
      }
    }
  }

  // Estimate audio duration from last word boundary (+250ms trailing decay),
  // falling back to MP3 bitrate calculation (48 kbps = 6000 bytes/sec).
  const lastWordEndMs = words.length > 0 ? words[words.length - 1].endMs + 250 : 0;
  const bitrateDurationMs = Math.round((audioStat.size / 6000) * 1000);
  const durationMs = Math.max(lastWordEndMs, bitrateDurationMs, 1000);

  const relPath = path.join(sceneDirRel, path.basename(audioFilePath)).replace(/\\/g, "/");

  return {
    publicPath: relPath,
    absolutePath: audioFilePath,
    durationMs,
    words,
  };
}
