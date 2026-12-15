import React, { useMemo } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { WordTiming } from "../types/manifest";

interface WordChunk {
  words: WordTiming[];
  startMs: number;
  endMs: number;
}

function groupWordsIntoChunks(words: WordTiming[], chunkSize = 4): WordChunk[] {
  const chunks: WordChunk[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    const slice = words.slice(i, i + chunkSize);
    if (slice.length === 0) continue;
    chunks.push({
      words: slice,
      startMs: slice[0].startMs,
      endMs: slice[slice.length - 1].endMs,
    });
  }
  return chunks;
}

export const Subtitles: React.FC<{
  words: WordTiming[];
  audioDelayFrames: number;
}> = ({ words, audioDelayFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const chunks = useMemo(() => groupWordsIntoChunks(words, 4), [words]);

  const relativeFrame = frame - audioDelayFrames;
  if (relativeFrame < 0 || chunks.length === 0) {
    return null;
  }

  const currentMs = (relativeFrame / fps) * 1000;

  // Keep the last chunk visible briefly until the next chunk starts
  const activeChunk = chunks.find((chunk, idx) => {
    const nextStart = chunks[idx + 1]?.startMs ?? chunk.endMs + 400;
    return currentMs >= chunk.startMs && currentMs < nextStart;
  });

  if (!activeChunk) {
    return null;
  }

  return (
    <div
      style={{
        position: "absolute",
        bottom: 280,
        left: 60,
        right: 60,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "12px 16px",
        textAlign: "center",
        pointerEvents: "none",
      }}
    >
      {activeChunk.words.map((w, idx) => {
        const isActive = currentMs >= w.startMs && currentMs <= w.endMs + 80;
        const wordStartFrame = Math.floor((w.startMs / 1000) * fps);
        const pop = isActive
          ? spring({
              frame: Math.max(0, relativeFrame - wordStartFrame),
              fps,
              config: { damping: 14, stiffness: 220 },
            })
          : 0;
        const wordScale = isActive ? interpolate(pop, [0, 1], [1, 1.08]) : 1;

        return (
          <span
            key={`${w.startMs}-${idx}`}
            style={{
              fontFamily:
                "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
              fontSize: 58,
              fontWeight: 900,
              lineHeight: 1.15,
              textTransform: "uppercase",
              letterSpacing: "-0.02em",
              color: isActive ? "#FFD60A" : "#FFFFFF",
              transform: `scale(${wordScale})`,
              textShadow:
                "0 4px 16px rgba(0,0,0,0.9), 0 2px 4px rgba(0,0,0,0.95), -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000",
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
};
