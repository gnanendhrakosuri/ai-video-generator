# API Design Document
## AI-Powered Video Creation Platform

**Document Version:** 1.0  
**Base Path:** `/api`  
**References:**
- [PRD.md](./PRD.md) — Product Requirements Document
- [SDD.md](./SDD.md) — Software Development Document
- [database_design.md](./database_design.md) — MongoDB Database Design

---

## 1. Conventions, Authentication & Error Handling

### 1.1 Response Envelope
All JSON endpoints return a consistent envelope:

```json
// Success
{
  "ok": true,
  "data": { ... }
}

// Error
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable summary",
    "details": {}
  }
}
```

### 1.2 Standard HTTP Status Codes
- `200 OK` — Synchronous read/update succeeded
- `201 Created` — Resource created (`Project`, `ScheduledPost`)
- `202 Accepted` — Asynchronous Inngest job queued (`jobId` returned)
- `400 Bad Request` — Zod validation error
- `401 Unauthorized` — Missing or expired session
- `403 Forbidden` — Resource owned by another user or non-admin accessing `/api/admin/*`
- `404 Not Found` — Document ID not found
- `429 Too Many Requests` — Rate limit / free-tier quota reached

### 1.3 Auth & Ownership
- Authentication uses **HTTP-only secure session cookies** (Auth.js / Better Auth).
- All `/api/projects/*`, `/api/social/*`, and `/api/calendar/*` routes enforce `project.userId === session.user.id`.
- All `/api/admin/*` routes enforce `session.user.role === 'admin'`.

---

## 2. Authentication & User Profile

| Method | Endpoint | Purpose | Request Body / Query | Response (`data`) |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Create user account | `{ email, password, name }` | `{ user: { id, email, name, role } }` |
| `POST` | `/api/auth/login` | Sign in & set cookie | `{ email, password }` | `{ user: { id, email, name, role } }` |
| `POST` | `/api/auth/logout` | Clear session cookie | — | `{ loggedOut: true }` |
| `POST` | `/api/auth/forgot-password` | Send reset link | `{ email }` | `{ sent: true }` |
| `POST` | `/api/auth/reset-password` | Apply new password | `{ token, newPassword }` | `{ reset: true }` |
| `GET` | `/api/users/me` | Get current profile | — | `{ id, email, name, role }` |
| `PATCH` | `/api/users/me` | Update profile name | `{ name }` | `{ id, email, name, role }` |

---

## 3. AI Idea Generation (PRD §5.3)

### `POST /api/ideas/generate`
Generates topic suggestions, titles, opening hooks, and content angles using Gemini.

- **Request:**
```json
{
  "niche": "AI productivity for Indian creators",
  "language": "en-IN",
  "count": 5
}
```
- **Response (`200`):**
```json
{
  "ok": true,
  "data": {
    "ideas": [
      {
        "title": "3 AI Habits Saving Creators 10 Hours Weekly",
        "hook": "Stop editing Reels manually for 4 hours every night.",
        "angle": "Actionable workflow breakdown",
        "suggestedDurationSec": 60
      }
    ]
  }
}
```

---

## 4. Projects & Storyboard (PRD §5.2, §5.4, §5.5, §5.11)

| Method | Endpoint | Purpose | Request / Query | Response (`data`) |
|---|---|---|---|---|
| `GET` | `/api/projects` | List user projects | `?status=completed&page=1&limit=20` | `{ items: ProjectSummary[], total }` |
| `POST` | `/api/projects` | Create draft project | `{ title?, topic, targetDurationSec?, aspectRatio?, language?, voiceId?, generationMode? }` | `{ project }` (`201`) |
| `GET` | `/api/projects/:id` | Get full project + scenes | — | `{ project, latestJob }` |
| `PATCH` | `/api/projects/:id` | Rename or update settings | `{ title?, targetDurationSec?, voiceId?, narrationVolume? }` | `{ project }` |
| `DELETE` | `/api/projects/:id` | Delete project & R2 assets | — | `{ deleted: true }` |

### `POST /api/projects/:id/storyboard`
Generates scene-by-scene script and storyboard via Gemini and saves `project.scenes`.

- **Request:** `{ "regenerate": false }`
- **Response (`200`):** `{ "scenes": [ /* SceneSubdoc[] */ ] }`

### `PATCH /api/projects/:id/storyboard`
Saves manual user edits to scene narration, visual prompts, on-screen text, motion, or transitions before generation.

- **Request:**
```json
{
  "scenes": [
    {
      "sceneNumber": 1,
      "narrationText": "Updated hook line...",
      "visualPrompt": "Vertical shot of creator desk...",
      "onScreenText": "STOP EDITING MANUALLY",
      "motion": "ken-burns-in",
      "transition": "fade"
    }
  ]
}
```
- **Response (`200`):** `{ "scenes": [ /* updated SceneSubdoc[] */ ] }`

---

## 5. Video Generation, Editing & Preview (PRD §5.6–§5.10)

### `POST /api/projects/:id/generate`
Triggers the full Inngest `video/project.generate` workflow (TTS + visuals + manifest + sandbox MP4 render).

- **Response (`202 Accepted`):**
```json
{
  "ok": true,
  "data": {
    "jobId": "6755a1...",
    "status": "queued"
  }
}
```

### `POST /api/projects/:id/scenes/:sceneNumber/regenerate`
Regenerates only the specified scene (`video/scene.regenerate`), preserving all other scenes.

- **Request:** `{ "regenerateAudio": true, "regenerateVisual": true, "narrationText?": "...", "visualPrompt?": "..." }`
- **Response (`202 Accepted`):** `{ "jobId": "6755a2...", "status": "queued" }`

### `POST /api/projects/:id/chat-edit`
Applies a natural-language editing instruction via Gemini (`video/project.edit-prompt`), updating only affected scenes and re-rendering.

- **Request:** `{ "instruction": "Make scene 2 more energetic and highlight keywords" }`
- **Response (`202 Accepted`):** `{ "jobId": "6755a3...", "status": "queued" }`

### `POST /api/projects/:id/render`
Re-renders the MP4 in the sandbox from the current `project.scenes` without regenerating AI assets (`video/project.render-only`).

- **Response (`202 Accepted`):** `{ "jobId": "6755a4...", "status": "queued" }`

### `GET /api/projects/:id/status`
Polls current generation job progress and returns a presigned MP4 download URL once `completed`.

- **Response (`200`):**
```json
{
  "ok": true,
  "data": {
    "projectStatus": "completed",
    "job": {
      "id": "6755a1...",
      "status": "completed",
      "currentStep": "render-in-sandbox",
      "errorMessage": null
    },
    "outputVideoUrl": "https://r2.example.com/presigned-mp4...",
    "durationSec": 58.4
  }
}
```

### `GET /api/projects/:id/preview`
Returns `VideoManifest` with short-lived presigned URLs for all scene audio/visuals so `@remotion/player` can preview immediately in the browser.

- **Response (`200`):** `{ "manifest": { /* VideoManifest with presigned URLs */ } }`

---

## 6. Social Accounts & Instagram Publishing (PRD §5.12)

| Method | Endpoint | Purpose | Request / Query | Response (`data`) |
|---|---|---|---|---|
| `GET` | `/api/social/accounts` | List connected accounts | — | `{ accounts: [{ id, platform, accountHandle, tokenExpiresAt }] }` |
| `GET` | `/api/social/instagram/connect` | Redirect to Meta OAuth | — | `302 Redirect` |
| `GET` | `/api/social/instagram/callback` | Exchange code & store encrypted token | `?code=...&state=...` | `302 Redirect` to dashboard |
| `DELETE` | `/api/social/accounts/:id` | Disconnect account | — | `{ disconnected: true }` |

### `POST /api/projects/:id/publish`
Publishes a completed video immediately to a connected Instagram account.

- **Request:**
```json
{
  "socialAccountId": "6755b0...",
  "caption": "3 AI habits that save hours every week!",
  "hashtags": ["ai", "contentcreator", "reels"]
}
```
- **Response (`202 Accepted`):** `{ "scheduledPostId": "6755c0...", "status": "publishing" }`

---

## 7. Content Calendar (PRD §5.13)

| Method | Endpoint | Purpose | Request / Query | Response (`data`) |
|---|---|---|---|---|
| `GET` | `/api/calendar` | List scheduled/published posts | `?from=2026-12-01&to=2026-12-31` | `{ posts: ScheduledPost[] }` |
| `POST` | `/api/calendar/schedule` | Schedule Reel via Inngest `sleepUntil` | `{ projectId, socialAccountId, caption, hashtags, scheduledFor }` | `{ post }` (`201`) |
| `PATCH` | `/api/calendar/:postId` | Reschedule or edit caption | `{ caption?, hashtags?, scheduledFor? }` | `{ post }` |
| `DELETE` | `/api/calendar/:postId` | Cancel scheduled post | — | `{ cancelled: true }` |

---

## 8. Administrative Dashboard (PRD §5.14)

All endpoints require `session.user.role === 'admin'`.

| Method | Endpoint | Purpose | Query | Response (`data`) |
|---|---|---|---|---|
| `GET` | `/api/admin/overview` | Platform KPIs | `?days=30` | `{ totalUsers, totalProjects, activeJobs, failedJobs, totalEstimatedCostUsd }` |
| `GET` | `/api/admin/users` | Paginated user list | `?page=1&limit=25` | `{ users, total }` |
| `GET` | `/api/admin/jobs` | Monitor generation jobs | `?status=failed&page=1` | `{ jobs, total }` |
| `POST` | `/api/admin/jobs/:jobId/retry` | Retry a failed job | — | `{ jobId, status: "queued" }` |
| `GET` | `/api/admin/usage` | AI provider usage & cost breakdown | `?from=...&to=...&provider=...` | `{ byProvider: [...], dailyTotals: [...] }` |

---

## 9. Internal Workflow Webhook

| Method | Endpoint | Purpose |
|---|---|---|
| `GET/POST/PUT` | `/api/inngest` | Inngest SDK handler serving `video/project.generate`, `video/scene.regenerate`, `video/project.edit-prompt`, `video/project.render-only`, and `social/post.schedule` |
