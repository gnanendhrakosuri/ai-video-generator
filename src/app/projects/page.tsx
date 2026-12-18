import * as React from "react";
import { redirect } from "next/navigation";
import { connectDB } from "@/db/connect";
import { Project } from "@/db/models";
import { getVerifiedDbUser } from "@/lib/auth";
import { AppShell } from "@/components/dashboard/app-shell";
import {
  ProjectsClient,
  type ProjectListItem,
} from "@/components/projects/projects-client";

export default async function ProjectsPage() {
  const user = await getVerifiedDbUser();
  if (!user) {
    redirect("/login?next=/projects");
  }

  await connectDB();

  const docs = await Project.find({ userId: user.id })
    .sort({ updatedAt: -1 })
    .limit(50)
    .select(
      "_id title topic status targetDurationSec aspectRatio language voiceId generationMode durationSec outputVideoKey createdAt updatedAt"
    )
    .lean();

  const initialItems: ProjectListItem[] = docs.map((p) => ({
    id: p._id.toString(),
    title: p.title,
    topic: p.topic,
    status: p.status,
    targetDurationSec: p.targetDurationSec,
    aspectRatio: p.aspectRatio,
    language: p.language,
    voiceId: p.voiceId,
    generationMode: p.generationMode,
    durationSec: p.durationSec ?? null,
    hasVideo: Boolean(p.outputVideoKey),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  return (
    <AppShell user={user}>
      <React.Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-xl border border-border bg-card" />
        }
      >
        <ProjectsClient initialItems={initialItems} />
      </React.Suspense>
    </AppShell>
  );
}
