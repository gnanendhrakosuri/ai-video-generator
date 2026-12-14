# Database Design Document
## AI-Powered Video Creation Platform (MongoDB + Mongoose)

**Document Version:** 1.0  
**Database Engine:** MongoDB (Mongoose ODM)  
**References:**
- [PRD.md](./PRD.md) — Product Requirements Document
- [SDD.md](./SDD.md) — Software Development Document

---

## 1. Data Modeling Strategy

This platform uses **MongoDB** with **Mongoose** (`timestamps: true` on all collections). The schema follows a **hybrid embedding + referencing** strategy:

- **Embedded inside `projects`:** `scenes[]` (storyboard + audio timings + visual keys) and `manifest` (`VideoManifest` snapshot) are embedded directly in the `Project` document.  
  *Why:* A video project has 4–20 scenes (well under MongoDB's 16 MB document limit), and the studio editor, Remotion `<Player>`, and timeline assembler always load/update a project's scenes together in a single atomic read/write.
- **Separate Referenced Collections:** `users`, `media_assets`, `generation_jobs`, `ai_usage_logs`, `social_accounts`, and `scheduled_posts` live in their own collections because they grow unboundedly over time or are queried independently (e.g., Admin cost analytics, Content Calendar, and R2/S3 garbage collection).

---

## 2. Collection Relationships

```mermaid
erDiagram
    users ||--o{ projects : owns
    users ||--o{ social_accounts : connects
    users ||--o{ scheduled_posts : schedules
    users ||--o{ ai_usage_logs : incurs
    projects ||--o{ media_assets : stores
    projects ||--o{ generation_jobs : executes
    projects ||--o{ scheduled_posts : publishes
    generation_jobs ||--o{ ai_usage_logs : logs
    social_accounts ||--o{ scheduled_posts : targets
```

---

## 3. Collection Schemas

### 3.1 `users`
Stores registered users and platform administrators (PRD §4, §5.1).

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | PK | Auto-generated |
| `email` | `String` | Required, Unique, Lowercase, Trimmed | Login identifier |
| `passwordHash` | `String` | Required (`select: false`) | Argon2 / bcrypt hash |
| `name` | `String` | Required, Trimmed | Display name |
| `role` | `String` | Enum: `['user', 'admin']`, Default: `'user'` | RBAC for Admin Dashboard |
| `resetTokenHash` | `String` | Optional (`select: false`) | Hashed password reset token |
| `resetTokenExpiresAt` | `Date` | Optional | Reset expiry |
| `lastLoginAt` | `Date` | Optional | Activity tracking |
| `createdAt` / `updatedAt` | `Date` | Auto | Mongoose timestamps |

---

### 3.2 `projects`
Stores video projects, their embedded storyboard scenes, and the assembled `VideoManifest` (PRD §5.2–§5.11).

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `'User'`, Required, Indexed | Owner |
| `title` | `String` | Required, Default: `'Untitled Video'` | Editable project name |
| `topic` | `String` | Required | User prompt / selected AI idea |
| `ideaMetadata` | `Object` | Optional | `{ hook, angle, suggestedTitles[] }` |
| `targetDurationSec` | `Number` | Required, Default: `60`, Min: `15`, Max: `300` | Flexible duration (PRD §5.5) |
| `aspectRatio` | `String` | Enum: `['9:16', '16:9']`, Default: `'9:16'` | Instagram-first (`9:16`) |
| `generationMode` | `String` | Enum: `['standard', 'premium']`, Default: `'standard'` | PRD §5.6 |
| `language` | `String` | Enum: `['en-IN', 'te-IN']`, Default: `'en-IN'` | India-focused English & Telugu |
| `voiceId` | `String` | Default: `'en-IN-NeerjaExpressiveNeural'` | Active TTS voice |
| `narrationVolume` | `Number` | Default: `0.65`, Min: `0`, Max: `1` | Tuned narration level |
| `backgroundMusic` | `Object` | Optional | `{ storageKey, volume: 0.12 }` |
| `status` | `String` | Enum: `['draft', 'processing', 'completed', 'failed']`, Default: `'draft'` | Dashboard status badge |
| `scenes` | `[SceneSubdoc]` | Default: `[]` | Embedded storyboard & assets |
| `manifest` | `Mixed` | Optional | Assembled `VideoManifest` JSON |
| `outputVideoKey` | `String` | Optional | S3/R2 key for final MP4 |
| `durationSec` | `Number` | Optional | Actual rendered duration |
| `createdAt` / `updatedAt` | `Date` | Auto | Mongoose timestamps |

#### Embedded `SceneSubdoc` Structure (`projects.scenes[]`)
| Field | Type | Notes |
|---|---|---|
| `sceneNumber` | `Number` | 1-based order |
| `targetDurationSec` | `Number` | LLM duration hint |
| `narrationText` | `String` | Editable voiceover script |
| `visualDescription` | `String` | Human-readable scene description |
| `visualPrompt` | `String` | Editable prompt for stock/AI visual |
| `onScreenText` | `String` | Short mobile title pill |
| `motion` | `String` | `'ken-burns-in' \| 'ken-burns-out' \| 'pan-left' \| 'static'` |
| `transition` | `String` | `'fade' \| 'slide' \| 'wipe' \| 'none'` |
| `audioKey` | `String` | S3/R2 key for scene MP3 |
| `audioDurationMs` | `Number` | Measured audio length for sync |
| `wordTimings` | `[{ word, startMs, endMs }]` | Word-level subtitle cues |
| `visualType` | `String` | `'image' \| 'video'` |
| `visualKey` | `String` | S3/R2 key for scene visual |

---

### 3.3 `media_assets`
Tracks every binary file in S3/R2 for auditing, reuse, and cleanup when a project is deleted.

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `'User'`, Required | Owner |
| `projectId` | `ObjectId` | Ref `'Project'`, Required, Indexed | Parent project |
| `sceneNumber` | `Number` | Optional | Null for full render / music |
| `kind` | `String` | Enum: `['audio', 'image', 'video', 'music', 'render']`, Required | Asset category |
| `storageKey` | `String` | Required, Unique | S3/R2 object key |
| `mimeType` | `String` | Required | e.g. `'video/mp4'`, `'audio/mpeg'` |
| `bytes` | `Number` | Required | File size for storage tracking |
| `provider` | `String` | Optional | e.g. `'edge-tts'`, `'wikimedia'`, `'remotion'` |
| `createdAt` | `Date` | Auto | Upload timestamp |

---

### 3.4 `generation_jobs`
Tracks asynchronous Inngest executions and step-level progress/errors (PRD §7.2, §7.5, §5.14).

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `'User'`, Required | Triggering user |
| `projectId` | `ObjectId` | Ref `'Project'`, Required, Indexed | Target project |
| `inngestRunId` | `String` | Optional, Indexed | Links to Inngest run logs |
| `jobType` | `String` | Enum: `['full_generate', 'scene_regen', 'conversational_edit', 'render_only']`, Required | Workflow type |
| `targetSceneNumbers` | `[Number]` | Default: `[]` | For scene-level edits |
| `instruction` | `String` | Optional | Conversational edit prompt |
| `status` | `String` | Enum: `['queued', 'running', 'completed', 'failed']`, Default: `'queued'` | Live job state |
| `currentStep` | `String` | Optional | e.g. `'tts-scene-2'`, `'render-in-sandbox'` |
| `errorMessage` | `String` | Optional | User-friendly failure reason |
| `startedAt` | `Date` | Optional | Execution start |
| `completedAt` | `Date` | Optional | Execution end |
| `createdAt` / `updatedAt` | `Date` | Auto | Mongoose timestamps |

---

### 3.5 `ai_usage_logs`
Records every AI/media provider call and estimated cost for Admin monitoring (PRD §5.14, §8, §9.3).

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `'User'`, Required | Associated user |
| `projectId` | `ObjectId` | Ref `'Project'`, Required | Associated project |
| `jobId` | `ObjectId` | Ref `'GenerationJob'`, Optional | Associated job |
| `provider` | `String` | Required | `'gemini' \| 'edge-tts' \| 'elevenlabs' \| 'google-tts' \| 'pixabay' \| 'flux' \| 'remotion'` |
| `operation` | `String` | Required | `'storyboard' \| 'chat_edit' \| 'tts' \| 'image' \| 'video' \| 'render'` |
| `unitType` | `String` | Enum: `['tokens', 'characters', 'images', 'seconds', 'renders']`, Required | Billing unit |
| `units` | `Number` | Required | Quantity consumed |
| `estimatedCostUsd` | `Number` | Required, Default: `0` | `0` for free-tier prototype providers |
| `latencyMs` | `Number` | Optional | Provider response time |
| `status` | `String` | Enum: `['success', 'error']`, Default: `'success'` | Error rate tracking |
| `createdAt` | `Date` | Auto | Time-series timestamp |

---

### 3.6 `social_accounts`
Stores connected Instagram (and future YouTube) OAuth credentials securely (PRD §5.12, §7.4).

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `'User'`, Required, Indexed | Account owner |
| `platform` | `String` | Enum: `['instagram', 'youtube']`, Required | Target platform |
| `externalAccountId` | `String` | Required | IG Business Account ID / Channel ID |
| `accountHandle` | `String` | Required | `@username` for UI display |
| `encryptedAccessToken` | `String` | Required (`select: false`) | AES-256-GCM encrypted |
| `encryptedRefreshToken` | `String` | Optional (`select: false`) | AES-256-GCM encrypted |
| `tokenExpiresAt` | `Date` | Optional | Token refresh trigger |
| `createdAt` / `updatedAt` | `Date` | Auto | Mongoose timestamps |

---

### 3.7 `scheduled_posts`
Powers the Content Calendar and Inngest scheduled publishing (PRD §5.12, §5.13).

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `'User'`, Required | Owner |
| `projectId` | `ObjectId` | Ref `'Project'`, Required | Video to publish |
| `socialAccountId` | `ObjectId` | Ref `'SocialAccount'`, Required | Target connected account |
| `platform` | `String` | Enum: `['instagram', 'youtube']`, Required | Denormalized for fast calendar queries |
| `caption` | `String` | Default: `''` | Post caption |
| `hashtags` | `[String]` | Default: `[]` | Tags |
| `scheduledFor` | `Date` | Required | Target publish UTC timestamp |
| `inngestEventId` | `String` | Optional | For cancelling scheduled runs |
| `status` | `String` | Enum: `['scheduled', 'publishing', 'published', 'failed', 'cancelled']`, Default: `'scheduled'` | Publishing state |
| `externalPostId` | `String` | Optional | Returned IG Media ID |
| `errorMessage` | `String` | Optional | API failure details |
| `publishedAt` | `Date` | Optional | Actual publish time |
| `createdAt` / `updatedAt` | `Date` | Auto | Mongoose timestamps |

---

## 4. Indexing Strategy

| Collection | Index Definition | Purpose |
|---|---|---|
| `users` | `{ email: 1 }` (`unique: true`) | Fast login & duplicate check |
| `projects` | `{ userId: 1, updatedAt: -1 }` | Dashboard project list sorted by recent |
| `projects` | `{ status: 1, createdAt: -1 }` | Admin monitoring of active/failed projects |
| `media_assets` | `{ projectId: 1 }` | Fast asset lookup & cascade delete from S3/R2 |
| `media_assets` | `{ storageKey: 1 }` (`unique: true`) | Prevent orphaned duplicate keys |
| `generation_jobs` | `{ projectId: 1, createdAt: -1 }` | Latest job status for a project |
| `generation_jobs` | `{ status: 1, createdAt: -1 }` | Admin failed-job & queue monitoring |
| `ai_usage_logs` | `{ createdAt: -1, provider: 1 }` | Admin cost & usage aggregation by provider |
| `ai_usage_logs` | `{ userId: 1, createdAt: -1 }` | Per-user consumption & free-tier quota checks |
| `social_accounts` | `{ userId: 1, platform: 1, externalAccountId: 1 }` (`unique: true`) | Prevent duplicate account connections |
| `scheduled_posts` | `{ userId: 1, scheduledFor: 1 }` | Content Calendar monthly/weekly range queries |
| `scheduled_posts` | `{ status: 1, scheduledFor: 1 }` | Scheduled publishing status checks |

---

## 5. Security & Lifecycle Rules

1. **Sensitive Field Projection:** `passwordHash`, `resetTokenHash`, `encryptedAccessToken`, and `encryptedRefreshToken` use `select: false` in Mongoose schemas so they are never accidentally serialized in API responses.
2. **Token Encryption:** OAuth tokens are encrypted at the application layer with **AES-256-GCM** (`iv:authTag:ciphertext`) using a server-side `TOKEN_ENCRYPTION_KEY` before writing to MongoDB.
3. **Project Deletion Cascade:** Deleting a `Project` triggers cleanup of its `media_assets` objects from S3/R2, cancels any pending `scheduled_posts` (`status = 'cancelled'`), and removes `media_assets` and `generation_jobs` references. `ai_usage_logs` are retained for Admin cost accounting.
