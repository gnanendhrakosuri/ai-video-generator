# Software Development Document (SDD)
## AI-Powered Video Creation Platform

**Document Version:** 1.0  
**Status:** Ready for Implementation  
**References:**
- [PRD.md](./PRD.md) — Product Requirements Document (v1.0)
- [video_pipeline_prototype_design.md](./video_pipeline_prototype_design.md) — Validated Video Pipeline Prototype Design

---

## 1. Purpose, Scope & PRD Alignment

This Software Development Document (SDD) translates the requirements in `PRD.md` and the architecture validated in our working prototype (`video_pipeline_prototype_design.md`) into a concrete engineering blueprint for building the SaaS application.

### Key Alignments & Updates from Prototype Learnings
1. **Instagram-First v1 Scope:**  
   Initial release targets **Instagram Reels (9:16 vertical, 1080×1920, 30fps)** end-to-end. YouTube (16:9) and additional platforms remain supported by the `VideoManifest` dimensions and a pluggable `SocialPublisher` interface, ready for Phase 2+.
2. **Remotion Replaces Raw FFmpeg Composition (PRD §8 Update):**  
   Rather than writing brittle raw FFmpeg filtergraphs for subtitles, transitions, and animations, **Remotion** (`@remotion/renderer`, `@remotion/transitions`) handles all composition, motion graphics, word-highlighted subtitles, and audio mixing—and invokes its bundled FFmpeg under the hood.
3. **Audio-First Timeline Synchronization:**  
   Validated in the prototype: TTS runs *before* scene durations are locked. Actual audio duration + tail padding + transition overlap frames determine each scene's `durationInFrames`, eliminating voice-to-video and subtitle drift.
4. **Inngest for Both Generation & Scheduling:**  
   **Inngest** orchestrates durable multi-step video generation (preserving completed scene assets on partial failure) *and* powers the **Content Calendar** (`step.sleepUntil`) without needing a separate cron/queue infrastructure.
5. **India-Focused Voice Strategy (English + Telugu):**  
   - **Dev / Free Prototype:** Edge TTS (`en-IN-NeerjaExpressiveNeural`, `en-GB-RyanNeural`, `te-IN-ShrutiNeural`, `te-IN-MohanNeural`).
   - **Commercial Production:** Swappable `TTSProvider` adapter supporting **Google Cloud TTS** / **ElevenLabs** / self-hosted **Kokoro** (per PRD §8).

---

## 2. Recommended Tech Stack & Libraries

| Layer | Choice | Why This Choice |
|---|---|---|
| **Web Framework** | **Next.js (App Router, TypeScript)** | Unified full-stack React UI, Server Actions / API routes, and native Remotion preview (`@remotion/player`) support. |
| **Database & ODM** | **MongoDB + Mongoose** | Document model fits nested `storyboard`, `scenes`, and `VideoManifest` structures naturally with flexible schema evolution. |
| **Authentication** | **Auth.js (NextAuth v5) or Better Auth** | Email/password + OAuth, secure HTTP-only sessions, password reset, and role-based access (`user` / `admin`). |
| **Object Storage** | **Cloudflare R2 or AWS S3 (S3-compatible)** | Zero/low egress cost for storing per-scene audio/visuals and rendered MP4s; presigned URLs for secure playback/download. |
| **Workflow & Scheduling** | **Inngest** | Durable step memoization, per-scene parallel fan-out, automatic retries, and `step.sleepUntil` for scheduled publishing. |
| **Video Engine** | **Remotion (`@remotion/player`, `@remotion/renderer`, `@remotion/transitions`)** | React-based compositions shared between browser preview (`<Player>`) and headless sandbox MP4 rendering. |
| **Render Sandbox** | **Dockerized Node + Chromium + FFmpeg Worker** *(upgradable to Remotion Lambda / Cloud Run)* | Isolates heavy Chromium/FFmpeg rendering from the Next.js web server behind a single `renderVideo(manifest)` interface. |
| **LLM / Script / Editing** | **Gemini API (`gemini-3.5-flash-lite` / configurable)** | Fast structured JSON outputs for ideation, storyboarding, and conversational edit diffs. |
| **TTS Provider** | **`TTSProvider` interface** (Edge TTS dev; Google Cloud TTS / ElevenLabs / Kokoro prod) | Word-level timestamps + replaceable commercial licensing. |
| **Visual Provider** | **`VisualProvider` interface** (Stock video/images + AI image/video) | Supports Standard mode (stock + motion) and Premium mode (AI video/image-to-video) per PRD §5.6. |
| **Validation & UI** | **Zod + Tailwind CSS + shadcn/ui** | Strict runtime schema validation for AI outputs and clean, accessible UI components. |

---

## 3. System Architecture

```mermaid
flowchart TB
    User["User / Admin Browser"] --> Next["Next.js App (UI + API Routes + Remotion Player)"]
    Next --> Auth["Auth & RBAC Layer"]
    Next --> DB[("MongoDB (Mongoose)")]
    Next --> Storage[("S3 / R2 Object Storage")]
    Next --> Inngest["Inngest Orchestrator"]

    Inngest --> LLM["LLMProvider (Gemini API)"]
    Inngest --> TTS["TTSProvider (Edge TTS / GCP / ElevenLabs)"]
    Inngest --> Vis["VisualProvider (Stock + AI Images/Video)"]
    Inngest --> Sandbox["Remotion Render Sandbox (Docker / Cloud Run / Lambda)"]
    Inngest --> Social["SocialPublisher (Instagram Graph API)"]

    TTS --> Storage
    Vis --> Storage
    Sandbox --> Storage
    Inngest --> DB
```

### Architectural Boundaries
- **Web App (`Next.js`):** Handles UI, auth, project CRUD, interactive storyboard editing, `<Player>` preview, and triggers Inngest events. **Never** runs heavy rendering or stores AI keys on the client.
- **Inngest Workers:** Execute long-running AI calls, log token/character usage to `ai_usage_logs`, and coordinate retries.
- **Render Sandbox:** Stateless worker that accepts a `VideoManifest` JSON + output key, renders the MP4 using Remotion, uploads it to Object Storage, and returns duration/render metrics.

---

## 4. Data & Storage Architecture

The platform separates **structured metadata** from **binary media files** (detailed collection schemas, embedded vs. referenced documents, and indexes are covered in the dedicated **Database Design Document**):

- **Document Store (MongoDB + Mongoose):**  
  Stores user accounts, project documents, embedded/referenced scenes, `VideoManifest` snapshots, generation job state, AI usage/cost logs, encrypted social OAuth tokens, and scheduled publishing records.
- **Object Storage (S3 / Cloudflare R2):**  
  Stores all generated audio narration MP3s, stock/AI visual assets, background music, and final rendered MP4s. The web app serves media to `@remotion/player` and downloads via short-lived presigned URLs.

---

## 5. Video Pipeline & `VideoManifest` Contract

Carrying forward the prototype's `VideoManifest` schema (`src/types/manifest.ts`), the SaaS version adds background music ducking and narration volume control:

- **Audio-First Assembly:**
  `durationInFrames = transitionInFrames + ceil((audioDurationMs + tailPaddingMs) / 1000 * fps) + nextTransitionOverlapFrames`
- **Browser Preview vs. Final Render:**  
  Because `@remotion/player` renders the exact same `<InstagramReel />` React component in the browser using `VideoManifest` + presigned asset URLs, users get an **instant, zero-render-cost preview** whenever they tweak text, subtitles, or scenes—and only pay compute cost for final MP4 rendering.

---

## 6. Inngest Workflows & Scheduling

### 6.1 Full Video Generation (`video/project.generate`)
1. `step.run("update-status-processing")`
2. `step.run("generate-storyboard")` → Gemini API → saves scenes on the project + logs `ai_usage_logs`.
3. **Parallel Fan-Out per Scene:**
   - `step.run("tts-scene-${n}")` → generates audio + word timings → uploads to S3/R2 → updates scene audio metadata.
   - `step.run("visual-scene-${n}")` → fetches stock or generates AI visual → uploads to S3/R2 → updates scene visual metadata.
4. `step.run("assemble-manifest")` → builds `VideoManifest` → saves `project.manifest`.
5. `step.run("render-in-sandbox")` → calls Render Sandbox → uploads MP4 → updates `project.outputVideoKey` & `status = 'completed'`.

### 6.2 Scene-Level Regeneration (`video/scene.regenerate`)
- Triggered when a user edits a single scene's narration or visual prompt (PRD §5.9, §5.10).
- Re-runs **only** `tts-scene-${n}` (if narration changed) and/or `visual-scene-${n}` (if visual changed), re-assembles `VideoManifest`, and re-renders the MP4—preserving all other scenes.

### 6.3 Conversational AI Editing (`video/project.edit-prompt`)
- Sends user instruction (e.g., *"Make scene 2 more engaging"* or *"Slow down narration"*) + current storyboard to Gemini.
- Gemini returns a structured `EditPlan` (`targetSceneNumbers`, `updatedFields`, `regenerateAudio`, `regenerateVisual`).
- Workflow executes only the required scene steps and re-renders.

### 6.4 Scheduled Publishing (`social/post.schedule`)
- Triggered when a user schedules a Reel on the **Content Calendar** (PRD §5.13).
- Uses `await step.sleepUntil("wait-for-publish-time", scheduledFor)` → checks post wasn't cancelled → calls `InstagramPublisher.publishReel()` → updates `scheduled_posts.status`.

---

## 7. Application Module & Repository Structure

*(Detailed endpoint contracts, request/response schemas, and error codes are specified in the dedicated **API Design Document**.)*

```text
src/
├── app/                    # Next.js App Router pages & API route handlers
│   ├── (auth)/             # Login, signup, password reset pages
│   ├── (dashboard)/        # Project library, studio editor, content calendar
│   ├── (admin)/            # Admin monitoring & cost analytics dashboard
│   └── api/                # REST endpoints + /api/inngest webhook handler
├── components/             # Shared UI components + Remotion Player wrapper
├── db/                     # MongoDB connection, Mongoose models, and repositories
├── inngest/                # Inngest client + durable workflow functions
├── providers/              # Pluggable adapters (LLM, TTS, Visual, SocialPublisher)
├── remotion/               # Shared compositions (InstagramReel, SceneView, Subtitles)
├── sandbox/                # Render Sandbox client + Docker worker entrypoint
├── timeline/               # Audio-first VideoManifest assembler
└── lib/                    # Auth, AES-256-GCM token crypto, S3/R2 storage, cost tracker
```

---

## 8. Security, Reliability & Cost Tracking

- **Credential & Token Security (PRD §7.4):**
  - All AI keys (`GEMINI_API_KEY`, TTS/Stock keys) live strictly in server/worker env vars.
  - Instagram OAuth tokens are encrypted at rest using **AES-256-GCM** before storing in `social_accounts`.
  - Every project/scene API route enforces `session.user.id === project.userId` (or `role === 'admin'` for admin routes).
- **Reliability (PRD §7.5):**
  - Inngest memoizes every completed step; retrying a failed job never re-charges or overwrites already-succeeded scenes.
  - `onFailure` handler marks `generation_jobs.status = 'failed'` with a clear user-facing error message and enables one-click retry.
- **Cost & Usage Tracking (PRD §5.14, §9.3):**
  - Every `LLMProvider`, `TTSProvider`, `VisualProvider`, and `RenderSandbox` call writes a document to `ai_usage_logs` with units + estimated USD cost, surfaced in the Admin Dashboard.

---

## 9. Phased Implementation Roadmap

### Milestone 1: Core SaaS Foundation & Pipeline Integration
- Initialize Next.js + MongoDB (Mongoose) + Auth + S3/R2 storage.
- Port the prototype's `remotion/`, `timeline/`, `providers/`, and `inngest/` modules into the app.
- Build **Dashboard** (project list, status badges) and **Create Video** flow (Topic → Storyboard → Generate → Preview/Download MP4).

### Milestone 2: Interactive Studio, Scene Editing & Hybrid Visuals
- Embed `@remotion/player` for instant browser preview before MP4 rendering.
- Add Storyboard/Scene Editor (edit text, switch voice `en-IN-NeerjaExpressiveNeural` / `en-GB-RyanNeural` / Telugu, adjust volume/music).
- Implement **Scene-Level Regeneration** and **Conversational AI Editing**.
- Add **Stock Video/Image** provider alongside AI images.

### Milestone 3: Instagram Publishing, Content Calendar & Admin
- Implement **Instagram Graph API** OAuth + direct Reels publishing (with download fallback).
- Build **Content Calendar** UI backed by Inngest `step.sleepUntil`.
- Build **Admin Dashboard** (users, active/failed jobs, AI provider usage & cost analytics).
