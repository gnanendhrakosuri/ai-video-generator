# Technical Design: AI Video Pipeline Prototype

**Goal:** Validate the core end-to-end video generation pipeline—from a text topic to a rendered MP4 with synchronized AI voiceover, animated subtitles, visuals, and transitions—before building the full SaaS platform (auth, dashboard, social publishing, admin).

**Core Stack:**
- **Workflow & Scheduling:** Inngest
- **Composition & Rendering:** Remotion (running inside an isolated Render Sandbox)
- **AI & Media Providers:** Gemini API (script/storyboard), TTS with timestamps (voiceover), Stock + AI Image APIs (visuals)

---

## 1. Prototype Scope

### In Scope (What We Will Validate)
1. **Topic → Structured Storyboard:** Generate a scene-by-scene script, visual prompts, and on-screen text from a single prompt + target duration (e.g., 45–60 seconds).
2. **Audio-First Voice & Subtitle Sync:** Generate per-scene narration and exact word/segment timestamps so visuals and subtitles lock to the real spoken audio.
3. **Hybrid Visual Sourcing:** Fetch stock video/images and/or generate AI images per scene.
4. **Remotion Rendering:** Assemble scenes, transitions, Ken Burns motion, background music (with ducking), and highlighted subtitles into a 1080p MP4.
5. **Inngest Orchestration:** Run each stage as a durable, retryable Inngest step with progress events and scene-level asset caching.

### Out of Scope for Prototype
- User authentication, project dashboard, and database CRUD UI
- Conversational editing UI (though the manifest structure will be designed to support it)
- YouTube / Instagram OAuth & publishing
- Content calendar, billing, and admin dashboard

---

## 2. Architecture & Data Flow

```mermaid
flowchart TD
    A["Trigger: topic + targetDuration + aspectRatio"] --> B["Inngest Function: generate-video-prototype"]
    B --> C["Step 1: Gemini API -> Script & Storyboard JSON"]
    C --> D["Step 2: Parallel per Scene -> TTS Audio + Word Timestamps"]
    C --> E["Step 3: Parallel per Scene -> Stock / AI Visual Assets"]
    D --> F["Step 4: Timeline Assembler -> VideoManifest JSON"]
    E --> F
    F --> G["Step 5: Render Sandbox -> Remotion renderMedia() -> MP4"]
    G --> H["Output: Rendered MP4 + Timing/Cost Metrics"]
```

### The Critical Design Principle: Audio-First Synchronization
A common pitfall in AI video pipelines is letting the LLM guess scene durations (e.g., "Scene 1: 5s") and then generating voiceover that turns out to be 7.2s—causing audio cutoffs, overlaps, or subtitle drift.

**Solution:**
1. The LLM outputs the **narration text** and a *target* duration hint to control word count.
2. **TTS runs before timeline locking.** We measure the exact duration of each scene's generated audio file (in milliseconds) and capture word-level (or phrase-level) timestamps.
3. The **Timeline Assembler** computes `startFrame` and `durationInFrames` from the actual audio duration + padding + transition overlap, guaranteeing 100% voice-to-video and subtitle sync.

---

## 3. Core Data Contract (`VideoManifest`)

The Inngest pipeline produces a single JSON manifest passed to Remotion as `inputProps`. Keeping Remotion as a pure, deterministic renderer of this manifest makes future features (scene regeneration, conversational editing, previewing) straightforward.

```ts
export interface VideoManifest {
  fps: number; // e.g., 30
  width: number; // 1080 (9:16 vertical) or 1920 (16:9 horizontal)
  height: number; // 1920 or 1080
  backgroundMusic?: {
    src: string;
    volume: number; // e.g., 0.12 (ducked under narration)
  };
  scenes: SceneNode[];
}

export interface SceneNode {
  id: string;
  index: number;
  durationInFrames: number; // Computed from audioMs + padding + transitionOverlap
  narration: {
    src: string;
    durationMs: number;
    words: WordTiming[];
  };
  visual: {
    type: "video" | "image";
    src: string;
    motion: "ken-burns-in" | "ken-burns-out" | "pan-left" | "static";
  };
  onScreenTitle?: string;
  transitionIn?: {
    type: "fade" | "slide" | "wipe" | "none";
    durationInFrames: number; // e.g., 15 frames (0.5s at 30fps)
  };
}

export interface WordTiming {
  word: string;
  startMs: number; // Relative to scene start
  endMs: number;
}
```

---

## 4. Inngest Workflow Design

Inngest maps directly to the PRD's reliability and scalability requirements (PRD §7.2, §7.5):

- **Event Trigger:** `video/prototype.requested` with `{ projectId, topic, targetDurationSec, aspectRatio }`.
- **Durable Steps:**
  1. `step.run("generate-storyboard", ...)` — Calls Gemini API with structured JSON output.
  2. **Parallel Fan-Out per Scene** (`Promise.all` over `step.run`):
     - `step.run("tts-scene-${i}", ...)` — Generates narration audio + word timestamps, uploads/saves to local/object storage, returns `{ src, durationMs, words }`.
     - `step.run("visual-scene-${i}", ...)` — Fetches stock clip/image or generates AI image, saves asset, returns `{ type, src }`.
  3. `step.run("assemble-manifest", ...)` — Computes exact frame counts, accounts for transition overlaps, and builds `VideoManifest`.
  4. `step.run("render-video-sandbox", ...)` — Sends `VideoManifest` to the Remotion render sandbox and returns the output MP4 path/URL + render duration.

**Why this helps later:**
- If Scene 3's visual generation fails, Inngest retries *only* `visual-scene-3`; Steps 1, 2, and other scenes are memoized and preserved.
- Future **scene-level editing** (PRD §5.9) simply re-runs the single affected scene step and calls `render-video-sandbox` with the updated manifest.

---

## 5. Remotion Composition & Sync Mechanics

Inside Remotion, the root `<Composition>` renders the `VideoManifest`:

1. **Scene Sequencing & Transition Overlap:**
   - Use `@remotion/transitions` (`<TransitionSeries>`).
   - **Important:** Transitions overlap adjacent scenes by `transitionDurationInFrames`. To prevent narration from overlapping across scenes, each scene's `durationInFrames` must be:
     `ceil((narration.durationMs + tailPaddingMs) / 1000 * fps) + nextTransitionOverlapFrames`
   - Narration `<Audio>` starts after `transitionIn.durationInFrames` so the voice begins cleanly once the visual transition settles.

2. **Subtitles & Keyword Highlighting:**
   - Convert `useCurrentFrame()` to `currentMs = (frame / fps) * 1000`.
   - Group `words` into readable 3–5 word chunks.
   - Highlight the active word where `currentMs >= word.startMs && currentMs <= word.endMs` using animated scale/color transitions.

3. **Audio Mixing:**
   - Per-scene narration `<Audio volume={1.0} />`.
   - Global background music `<Audio loop volume={0.12} />` (or dynamically ducked during active narration).

---

## 6. Sandbox Strategy for Remotion Rendering

Remotion requires Node.js, a headless Chromium browser, and FFmpeg. Running it in a sandbox keeps rendering isolated from the main app server.

| Option | How It Works | Best For | Pros | Cons |
|---|---|---|---|---|
| **A. Docker Render Sandbox (Local / VPS)** | Container with Node + Chromium + FFmpeg exposing a small HTTP/worker endpoint calling `renderMedia()` | **Prototype & early MVP** | Zero cloud vendor lock-in, fast iteration, easy debugging, low cost | Single-machine concurrency limits |
| **B. Cloud Sandbox (E2B / Modal / Cloud Run)** | Ephemeral container spun up per render job | Multi-user SaaS before Lambda | Isolated per job, scales to zero, supports custom fonts/FFmpeg | Cold start (3–10s), container image management |
| **C. Remotion Lambda (AWS)** | Distributed chunked rendering across AWS Lambda | High-volume production SaaS | Very fast parallel renders (10–30s for 60s video), battle-tested | AWS setup, IAM/S3 config overhead for a prototype |

**Recommendation:** Build the prototype with **Option A (Dockerized Remotion Sandbox)** or direct local `renderMedia()` wrapped behind a clean `renderVideo(manifest)` interface. Because the interface only takes `VideoManifest` and returns an MP4 URL, you can swap to **Remotion Lambda** or **Cloud Run/Modal** later without changing Inngest or Remotion compositions.

---

## 7. Provider Stack for the Prototype

| Capability | Prototype Choice | Why |
|---|---|---|
| **Script & Storyboard** | Gemini API (Structured JSON) | Fast, reliable JSON schema adherence |
| **Voiceover + Timestamps** | Google Cloud TTS (with `enableTimePointing`) or ElevenLabs / Kokoro + Whisper | Word-level timestamps are essential for accurate subtitle highlighting |
| **Visuals** | Pexels API (stock video/images) + Gemini Imagen / FLUX (AI images) | Tests the hybrid visual pipeline from PRD §5.6 at near-zero cost |
| **Rendering** | Remotion (`@remotion/renderer`, `@remotion/transitions`) | React-based motion graphics, deterministic frame rendering, built-in FFmpeg |

---

## 8. Prototype Success Criteria

Once we build and run the prototype on 2–3 test topics (e.g., a 45-second 9:16 short and a 60-second 16:9 explainer), we will evaluate:
1. **Audio-Visual Sync:** Does every scene transition cleanly without cutting off narration?
2. **Subtitle Accuracy:** Do highlighted words match the spoken audio within ±1 frame (~33ms)?
3. **Visual Quality:** Do stock clips, AI images (with Ken Burns motion), on-screen titles, and transitions look cohesive?
4. **Pipeline Reliability:** Does Inngest cleanly retry a simulated failure without regenerating already-completed scenes?
5. **Render Speed & Cost:** What is the end-to-end generation time and estimated API/compute cost per minute of video?
