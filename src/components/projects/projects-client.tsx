"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
  Film,
  Mic2,
  Sparkles,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { STATUS_STYLES, VOICE_OPTIONS } from "@/lib/project-constants";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface ProjectListItem {
  id: string;
  title: string;
  topic: string;
  status: "draft" | "processing" | "completed" | "failed";
  targetDurationSec: number;
  aspectRatio: "9:16" | "16:9";
  language: "en-IN" | "te-IN";
  voiceId: string;
  generationMode: "standard" | "premium";
  durationSec: number | null;
  hasVideo: boolean;
  createdAt: string;
  updatedAt: string;
}

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: "all", label: "All" },
  { value: "completed", label: "Completed" },
  { value: "processing", label: "Processing" },
  { value: "draft", label: "Draft" },
  { value: "failed", label: "Failed" },
];

export function ProjectsClient({
  initialItems,
}: {
  initialItems: ProjectListItem[];
}) {
  const searchParams = useSearchParams();
  const [items, setItems] = React.useState<ProjectListItem[]>(initialItems);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(
    searchParams.get("new") === "1"
  );

  // Create form state
  const [topic, setTopic] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [targetDurationSec, setTargetDurationSec] = React.useState(60);
  const [language, setLanguage] = React.useState<"en-IN" | "te-IN">("en-IN");
  const [voiceId, setVoiceId] = React.useState("en-IN-NeerjaExpressiveNeural");
  const [generationMode, setGenerationMode] = React.useState<"standard" | "premium">("standard");
  const [creating, setCreating] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Rename, delete & generation state
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingTitle, setEditingTitle] = React.useState("");
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [jobSteps, setJobSteps] = React.useState<Record<string, string>>({});
  const [videoUrls, setVideoUrls] = React.useState<Record<string, string>>({});

  const processingIds = React.useMemo(
    () => items.filter((p) => p.status === "processing").map((p) => p.id),
    [items]
  );

  const pollingRef = React.useRef(false);

  React.useEffect(() => {
    if (processingIds.length === 0) return;

    const timer = setInterval(async () => {
      if (pollingRef.current) return;
      pollingRef.current = true;
      try {
        await Promise.all(
          processingIds.map(async (id) => {
            try {
              const res = await fetch(`/api/projects/${id}/status`);
              if (!res.ok) return;
              const json = (await res.json()) as {
                ok: boolean;
                data?: {
                  projectStatus: ProjectListItem["status"];
                  durationSec: number | null;
                  videoUrl: string | null;
                  job: {
                    currentStep: string | null;
                    errorMessage: string | null;
                  } | null;
                };
              };
              if (!json.ok || !json.data) return;

              const { projectStatus, durationSec, videoUrl, job } = json.data;
              if (job?.currentStep) {
                setJobSteps((prev) => ({ ...prev, [id]: job.currentStep! }));
              }
              if (videoUrl) {
                setVideoUrls((prev) => ({ ...prev, [id]: videoUrl }));
              }
              if (projectStatus !== "processing") {
                setItems((prev) =>
                  prev.map((item) =>
                    item.id === id
                      ? {
                          ...item,
                          status: projectStatus,
                          durationSec: durationSec ?? item.durationSec,
                          hasVideo: Boolean(videoUrl) || item.hasVideo,
                        }
                      : item
                  )
                );
                if (projectStatus === "failed" && job?.errorMessage) {
                  setActionError(job.errorMessage);
                }
              }
            } catch {
              // Ignore transient polling errors
            }
          })
        );
      } finally {
        pollingRef.current = false;
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [processingIds]);

  async function handleGenerate(id: string) {
    setActionError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/projects/${id}/generate`, {
        method: "POST",
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.ok) {
        setActionError(json?.error?.message || "Unable to start generation.");
        return;
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "processing" } : item
        )
      );
      setJobSteps((prev) => ({ ...prev, [id]: "queued" }));
    } catch {
      setActionError("Network error while starting generation.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownload(id: string) {
    const cached = videoUrls[id];
    if (cached) {
      window.open(cached, "_blank", "noopener,noreferrer");
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch(`/api/projects/${id}/status`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: { videoUrl: string | null };
      };
      if (json.ok && json.data?.videoUrl) {
        setVideoUrls((prev) => ({ ...prev, [id]: json.data!.videoUrl! }));
        window.open(json.data.videoUrl, "_blank", "noopener,noreferrer");
      } else {
        setActionError("Rendered video is not available yet.");
      }
    } catch {
      setActionError("Unable to fetch video download link.");
    } finally {
      setBusyId(null);
    }
  }

  function handleLanguageChange(nextLang: "en-IN" | "te-IN") {
    setLanguage(nextLang);
    setVoiceId(VOICE_OPTIONS[nextLang][0].id);
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setCreating(true);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          title: title.trim() || undefined,
          targetDurationSec: Number(targetDurationSec),
          aspectRatio: "9:16",
          language,
          voiceId,
          generationMode,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { project: ProjectListItem };
        error?: { message?: string };
      };

      if (!res.ok || !json.ok || !json.data?.project) {
        setFormError(json.error?.message || "Unable to create project.");
        return;
      }

      setItems((prev) => [json.data!.project, ...prev]);
      setTopic("");
      setTitle("");
      setShowCreate(false);
    } catch {
      setFormError("Network error while creating project.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRename(id: string) {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setActionError("Project title cannot be empty.");
      return;
    }
    setActionError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { project: Partial<ProjectListItem> };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data?.project) {
        setActionError(json.error?.message || "Unable to rename project.");
        return;
      }
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, title: json.data!.project.title || trimmed }
            : item
        )
      );
      setEditingId(null);
    } catch {
      setActionError("Network error while renaming project.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setActionError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string };
      } | null;

      if (!res.ok || (json && !json.ok)) {
        setActionError(json?.error?.message || "Unable to delete project.");
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setActionError("Network error while deleting project.");
    } finally {
      setBusyId(null);
    }
  }

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.topic.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Projects</h1>
          <p className="text-sm text-muted-foreground">
            Manage your 9:16 Instagram Reel projects, drafts, and renders.
          </p>
        </div>
        <Button
          onClick={() => setShowCreate((prev) => !prev)}
          className="gap-2"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "Close" : "New Project"}
        </Button>
      </div>

      {showCreate ? (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>Create New Reel Project</CardTitle>
            <CardDescription>
              Start a draft project and configure its topic, language,
              voiceover, and target duration.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleCreate}>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {formError ? (
                <div
                  role="alert"
                  className="sm:col-span-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {formError}
                </div>
              ) : null}

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="topic">Video Topic or Idea *</Label>
                <Input
                  id="topic"
                  placeholder="e.g., 3 AI habits saving Indian creators 10 hours every week"
                  required
                  minLength={3}
                  maxLength={500}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Project Title (Optional)</Label>
                <Input
                  id="title"
                  placeholder="Auto-generated from topic if blank"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="duration">Target Duration (seconds)</Label>
                <Input
                  id="duration"
                  type="number"
                  min={15}
                  max={300}
                  value={targetDurationSec}
                  onChange={(e) => setTargetDurationSec(Number(e.target.value))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="language">Language</Label>
                <select
                  id="language"
                  value={language}
                  onChange={(e) =>
                    handleLanguageChange(e.target.value as "en-IN" | "te-IN")
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="en-IN">Indian English (en-IN)</option>
                  <option value="te-IN">Telugu (te-IN)</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="voice">Voiceover Preset</Label>
                <select
                  id="voice"
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {VOICE_OPTIONS[language].map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="mode">Generation Mode</Label>
                <select
                  id="mode"
                  value={generationMode}
                  onChange={(e) =>
                    setGenerationMode(e.target.value as "standard" | "premium")
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="standard">Standard (Stock / AI Images + Motion)</option>
                  <option value="premium">Premium (AI Video Clips)</option>
                </select>
              </div>
            </CardContent>
            <CardFooter className="gap-3">
              <Button type="submit" disabled={creating}>
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Project"
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </Button>
            </CardFooter>
          </form>
        </Card>
      ) : null}

      {/* Filter Tabs + Search */}
      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab.value}
              type="button"
              size="sm"
              variant={statusFilter === tab.value ? "default" : "outline"}
              onClick={() => setStatusFilter(tab.value)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search projects..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Project Grid */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary">
              <Film className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold">No matching projects</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {items.length === 0
                ? "Create your first Reel project above to get started."
                : "Try clearing your search or switching the status filter."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const isEditing = editingId === project.id;
            const isBusy = busyId === project.id;

            return (
              <Card key={project.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        STATUS_STYLES[project.status] || STATUS_STYLES.draft
                      }`}
                    >
                      {project.status}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {project.aspectRatio} • {project.targetDurationSec}s
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleRename(project.id);
                          } else if (e.key === "Escape") {
                            setEditingId(null);
                          }
                        }}
                        className="h-8 text-sm"
                        autoFocus
                      />
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 shrink-0"
                        disabled={isBusy}
                        onClick={() => handleRename(project.id)}
                        aria-label="Save title"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 shrink-0"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel rename"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <CardTitle className="line-clamp-1 text-base">
                      {project.title}
                    </CardTitle>
                  )}
                </CardHeader>

                <CardContent className="space-y-2">
                  <CardDescription className="line-clamp-2">
                    {project.topic}
                  </CardDescription>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Mic2 className="h-3.5 w-3.5" />
                    <span>{project.language}</span>
                    <span>•</span>
                    <span className="capitalize">{project.generationMode}</span>
                  </div>
                  {project.status === "processing" && jobSteps[project.id] ? (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Step: {jobSteps[project.id]}</span>
                    </div>
                  ) : null}
                </CardContent>

                <CardFooter className="flex-wrap justify-end gap-2 border-t border-border/60 pt-3">
                  {confirmDeleteId === project.id ? (
                    <>
                      <span className="mr-auto text-xs text-muted-foreground">
                        Delete project?
                      </span>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={isBusy}
                        onClick={() => handleDelete(project.id)}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Confirm"
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <>
                      {project.status === "completed" && project.hasVideo ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="mr-auto gap-1.5"
                          disabled={isBusy}
                          onClick={() => handleDownload(project.id)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          MP4
                        </Button>
                      ) : project.status !== "processing" ? (
                        <Button
                          size="sm"
                          className="mr-auto gap-1.5"
                          disabled={isBusy}
                          onClick={() => handleGenerate(project.id)}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          Generate
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1.5"
                        disabled={isBusy}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setEditingId(project.id);
                          setEditingTitle(project.title);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Rename
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1.5 text-destructive hover:text-destructive"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingId(null);
                          setConfirmDeleteId(project.id);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
