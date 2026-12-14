import { Storyboard, StoryboardSchema } from "../types/manifest.js";

const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

export async function generateStoryboard(params: {
  topic: string;
  targetDurationSec: number;
  aspectRatio: "9:16" | "16:9";
}): Promise<Storyboard> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in environment variables.");
  }

  const sceneCount = Math.max(4, Math.min(7, Math.round(params.targetDurationSec / 8)));
  const targetWords = Math.round(params.targetDurationSec * 2.3); // ~140 wpm natural Reels pace

  const systemInstruction = [
    "You are an expert short-form Instagram Reels scriptwriter and visual director.",
    "Always return valid JSON matching the requested schema, with no markdown fences.",
    "Write punchy, conversational narration meant to be spoken aloud by an AI voiceover.",
    "Do NOT include stage directions, emojis, or hashtags inside narrationText.",
    "Keep onScreenText very short (2 to 5 words max) for crisp mobile readability.",
    "Make visualPrompt vivid, cinematic, vertical 9:16 photography/illustration style, with no text in the image.",
  ].join(" ");

  const userPrompt = `Create a ${params.targetDurationSec}-second Instagram Reel (${params.aspectRatio}) storyboard about:
"${params.topic}"

Requirements:
- Exactly ${sceneCount} scenes.
- Total narration across all scenes should be roughly ${targetWords} words.
- Scene 1 must be a strong 3-5 second scroll-stopping hook.
- Vary motion ("ken-burns-in", "ken-burns-out", "pan-left") and transitions ("fade", "slide", "wipe") naturally.

Return JSON with this exact shape:
{
  "title": "string",
  "hook": "string",
  "scenes": [
    {
      "sceneNumber": 1,
      "targetDurationSec": 7,
      "narrationText": "Spoken voiceover text only",
      "visualDescription": "What viewer sees",
      "visualPrompt": "Detailed vertical 9:16 cinematic image prompt, no text",
      "onScreenText": "2-4 WORD TITLE",
      "transition": "fade",
      "motion": "ken-burns-in"
    }
  ]
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_MODEL}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errorText}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Gemini API returned an empty response.");
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned);
  return StoryboardSchema.parse(parsed);
}
