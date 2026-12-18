# Project Status & Feature Breakdown
## AI-Powered Video Creation Platform

**Last Updated:** 2026-12-14  
**Scope (v1):** Instagram Reels (9:16, 1080×1920, 30fps) • Indian English (`en-IN`) & Telugu (`te-IN`) • Next.js + MongoDB + Inngest + Remotion  
**References:** [PRD.md](./PRD.md) | [SDD.md](./SDD.md) | [database_design.md](./database_design.md) | [api_design.md](./api_design.md) | [video_pipeline_prototype_design.md](./video_pipeline_prototype_design.md)

---

## Summary Progress

| Area | Status | Notes |
|---|---|---|
| **1. Architecture & Planning Docs** | ✅ Completed | PRD, SDD, Prototype Design, MongoDB Design, API Design, Status |
| **2. UI/UX Designs (Google Stitch)** | ✅ Completed | 7 Creative AI Studio screens + StitchMCP connected |
| **3. Core Video Pipeline Prototype** | ✅ Completed | Gemini + Edge TTS + Remotion 9:16 MP4 verified |
| **4. SaaS Foundation (Next.js + MongoDB + Storage)** | ✅ Completed | Next.js, Theme, MongoDB, S3/R2 client & AES-256-GCM (#23–#27) |
| **5. Auth & User Management** | ✅ Completed | Register, Login, Logout, Middleware, Password Reset & Settings (#28–#32) |
| **6. UI Pages & Theme (Stitch → Next.js)** | 🟡 In Progress | Dashboard & My Projects done (#33–#34); Studio, Calendar & Accounts pending |
| **7. Interactive Studio, Scene Editing & Preview** | ⏳ Pending | Milestone 2 |
| **8. Instagram Publishing & Content Calendar** | ⏳ Pending | Milestone 3 |
| **9. Admin Dashboard & Cost Monitoring** | ⏳ Pending | Milestone 3 |

---

## Feature Tracker (All Features)

| # | Feature Name | Category / Milestone | Status | Notes |
|---|---|---|---|---|
| 1 | Product Requirements Document (`PRD.md`) | Documentation | ✅ Completed | Initial SaaS requirements |
| 2 | Video Pipeline Prototype Design (`video_pipeline_prototype_design.md`) | Documentation | ✅ Completed | Audio-first sync & Remotion sandbox design |
| 3 | Software Development Document (`SDD.md`) | Documentation | ✅ Completed | Next.js, MongoDB, Inngest, Remotion, IG-first |
| 4 | MongoDB Database Design (`database_design.md`) | Documentation | ✅ Completed | 7 collections, embedded scenes, indexes |
| 5 | API Design Document (`api_design.md`) | Documentation | ✅ Completed | REST endpoints & Inngest triggers |
| 6 | Project Status Document (`project_status.md`) | Documentation | ✅ Completed | Granular feature tracker |
| 7 | StitchMCP Connection & Project Setup | UI/UX Design | ✅ Completed | Connected `projects/15604405884153054` |
| 8 | Main Homepage Dashboard Design | UI/UX Design (Stitch) | ✅ Completed | Creative AI Studio light theme |
| 9 | Create New Video Design | UI/UX Design (Stitch) | ✅ Completed | 4-step flow + 9:16 preview |
| 10 | AI Idea Generator Design | UI/UX Design (Stitch) | ✅ Completed | Hooks, viral score & niche selector |
| 11 | My Projects Design | UI/UX Design (Stitch) | ✅ Completed | Status filters & project cards |
| 12 | Content Calendar Design | UI/UX Design (Stitch) | ✅ Completed | Monthly schedule view |
| 13 | Connected Accounts Design | UI/UX Design (Stitch) | ✅ Completed | Social OAuth management UI |
| 14 | Settings Design | UI/UX Design (Stitch) | ✅ Completed | Profile, defaults & security UI |
| 15 | Stitch Design Audit vs PRD/SDD | UI/UX Design | ✅ Completed | Identified v1 scope cleanups & missing screens |
| 16 | Gemini Storyboard Generator (`src/providers/gemini.ts`) | Prototype Pipeline | ✅ Completed | Structured JSON scenes & prompts |
| 17 | Edge TTS + Word Timestamps (`src/providers/tts.ts`) | Prototype Pipeline | ✅ Completed | `en-IN-NeerjaExpressiveNeural`, `en-GB-RyanNeural`, Telugu presets |
| 18 | Free Visual Provider (`src/providers/visual.ts`) | Prototype Pipeline | ✅ Completed | Wikimedia Commons + Picsum fallback |
| 19 | Audio-First Timeline Assembler (`src/timeline/assemble.ts`) | Prototype Pipeline | ✅ Completed | Locks frame durations to spoken audio |
| 20 | Remotion 9:16 Composition (`src/remotion/`) | Prototype Pipeline | ✅ Completed | Ken Burns motion, transitions, subtitles, `0.65` vol |
| 21 | Remotion Render Sandbox Wrapper (`src/sandbox/render.ts`) | Prototype Pipeline | ✅ Completed | Verified 1080×1920 MP4 output |
| 22 | Inngest Workflow Skeleton (`src/inngest/`) | Prototype Pipeline | ✅ Completed | Step-based orchestration ready for SaaS |
| 23 | Next.js (App Router) + Tailwind + shadcn/ui Setup | Milestone 1 (Foundation) | ✅ Completed | Core web app scaffold (`next`, Tailwind v4, `Button`/`Card`, `components.json`) |
| 24 | Light / Dark Theme Toggle & Tokens | Milestone 1 (Foundation) | ✅ Completed | `#f9f9ff` / `#0B0F19` + `#635bff` accent + `ThemeToggle` |
| 25 | MongoDB + Mongoose Connection & Schemas | Milestone 1 (Foundation) | ✅ Completed | `src/db/connect.ts` + all 7 models & indexes in `src/db/models/` |
| 26 | S3 / Cloudflare R2 Storage Client | Milestone 1 (Foundation) | ✅ Completed | `src/lib/storage.ts` (upload, presigned URLs, batch delete) |
| 27 | AES-256-GCM Token Encryption Utility | Milestone 1 (Foundation) | ✅ Completed | `src/lib/crypto.ts` (`encryptToken` / `decryptToken`) |
| 28 | User Sign Up (`POST /api/auth/register`) & UI | Milestone 1 (Auth) | ✅ Completed | Email, bcrypt password hashing, Zod validation & `/register` |
| 29 | User Login (`POST /api/auth/login`) & UI | Milestone 1 (Auth) | ✅ Completed | HTTP-only `cas_session` cookie (JWT) & `/login` |
| 30 | User Logout & Auth Route Protection | Milestone 1 (Auth) | ✅ Completed | `POST /api/auth/logout` + `src/middleware.ts` RBAC |
| 31 | Forgot & Reset Password Flow | Milestone 1 (Auth) | ✅ Completed | `/api/auth/forgot-password`, `/api/auth/reset-password`, `/forgot-password` & `/reset-password` |
| 32 | Profile & Change Password in Settings | Milestone 1 (Auth) | ✅ Completed | `GET/PATCH /api/users/me` + `/settings` UI |
| 33 | Main Homepage Dashboard Page (Next.js) | Milestone 1 (UI) | ✅ Completed | `AppShell` + `/dashboard` KPIs & recent projects |
| 34 | My Projects Page (Next.js) | Milestone 1 (UI) | ✅ Completed | `/projects` status filter, search, create, rename & delete |
| 35 | Create, Rename & Delete Project APIs | Milestone 1 (Projects) | ✅ Completed | `GET/POST /api/projects` & `GET/PATCH/DELETE /api/projects/[id]` + R2 cleanup |
| 36 | Port Prototype Pipeline to SaaS + Inngest `/api/inngest` | Milestone 1 (Pipeline) | ✅ Completed | `src/inngest/saas-generate.ts`, `/api/inngest`, `POST /api/projects/[id]/generate` |
| 37 | Async Job Status Polling (`GET /api/projects/:id/status`) | Milestone 1 (Pipeline) | ✅ Completed | Live `currentStep` progress + MP4 URL in `/projects` |
| 38 | Background Music + Audio Ducking in Remotion | Milestone 1 (Pipeline) | ⏳ Pending | Low-volume music (`0.12`) under narration |
| 39 | Dockerized Remotion Render Sandbox Worker | Milestone 1 (Pipeline) | ⏳ Pending | Isolate Chromium + FFmpeg rendering |
| 40 | AI Idea Generator Page & API (`POST /api/ideas/generate`) | Milestone 2 (Studio) | ⏳ Pending | Topics, hooks, angles (`en-IN` / `te-IN`) |
| 41 | Create New Video & Storyboard Editor Page | Milestone 2 (Studio) | ⏳ Pending | Convert Stitch screen + flexible duration |
| 42 | Voice, Language, Speed & Generation Mode Controls | Milestone 2 (Studio) | ⏳ Pending | `en-IN` / `te-IN` voices, `Standard`/`Premium` |
| 43 | Storyboard Generate & Edit APIs (`POST/PATCH /storyboard`) | Milestone 2 (Studio) | ⏳ Pending | Save manual scene/script edits |
| 44 | Live Browser Preview (`@remotion/player`) | Milestone 2 (Preview) | ⏳ Pending | `GET /api/projects/:id/preview` with signed URLs |
| 45 | Subtitle Appearance & Position Customization | Milestone 2 (Preview) | ⏳ Pending | Customize text style & placement |
| 46 | Per-Scene Regeneration (`video/scene.regenerate`) | Milestone 2 (Editing) | ⏳ Pending | Regenerate single scene audio/visual only |
| 47 | Conversational AI Editing (`POST /api/projects/:id/chat-edit`) | Milestone 2 (Editing) | ⏳ Pending | Natural-language edits via Gemini |
| 48 | Render-Only Trigger & Download MP4 | Milestone 2 (Editing) | ⏳ Pending | `POST /api/projects/:id/render` |
| 49 | Stock Video / Image Provider (Pixabay / Pexels) | Milestone 2 (Visuals) | ⏳ Pending | Hybrid stock + AI image visuals |
| 50 | Connected Accounts Page (Instagram-first) | Milestone 3 (Social) | ⏳ Pending | Remove FB/TikTok/X/LinkedIn; YouTube "Coming Soon" |
| 51 | Instagram OAuth Connect & Callback | Milestone 3 (Social) | ⏳ Pending | Meta OAuth + encrypted token storage |
| 52 | Direct Publish to Instagram Reels (`POST /publish`) | Milestone 3 (Social) | ⏳ Pending | Instagram Graph API + MP4 fallback |
| 53 | Content Calendar Page & Scheduling APIs | Milestone 3 (Calendar) | ⏳ Pending | `GET/POST/PATCH/DELETE /api/calendar` |
| 54 | Inngest Scheduled Publishing (`step.sleepUntil`) | Milestone 3 (Calendar) | ⏳ Pending | Auto-publish at scheduled time + cancel support |
| 55 | AI Usage & Cost Logger (`ai_usage_logs`) | Milestone 3 (Admin) | ⏳ Pending | Track units, latency & USD cost per provider |
| 56 | Admin Dashboard UI (KPIs, Users, Jobs, Costs) | Milestone 3 (Admin) | ⏳ Pending | Built in Creative AI Studio theme + `admin` RBAC |
| 57 | Admin APIs (`overview`, `users`, `jobs`, `retry`, `usage`) | Milestone 3 (Admin) | ⏳ Pending | Monitor & retry failed generation jobs |

---

## Deferred / Out of Scope for v1 (Future Releases)

| # | Feature Name | PRD Reference | Status | Notes |
|---|---|---|---|---|
| 58 | YouTube 16:9 Shorts/Video Publishing | PRD §5.12 | 🚫 Deferred (v2) | `SocialPublisher` interface ready |
| 59 | Subscriptions, Payments & Credit Purchases | PRD §9.3 | 🚫 Deferred (v2) | Internal cost tracking only in v1 |
| 60 | Social Media Performance Analytics | PRD §10 | 🚫 Deferred (v2) | Views, likes, engagement charts |
| 61 | AI Avatars, Brand Kits, Blog/PDF-to-Video, Teams | PRD §10 | 🚫 Deferred (v2) | Future enhancements |
