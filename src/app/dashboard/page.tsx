import Link from "next/link";
import { redirect } from "next/navigation";
import mongoose from "mongoose";
import {
  Plus,
  Film,
  CheckCircle2,
  Clock,
  FileEdit,
  ArrowRight,
  Mic2,
} from "lucide-react";
import { connectDB } from "@/db/connect";
import { Project } from "@/db/models";
import { getVerifiedDbUser } from "@/lib/auth";
import { STATUS_STYLES } from "@/lib/project-constants";
import { AppShell } from "@/components/dashboard/app-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function DashboardPage() {
  const user = await getVerifiedDbUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  await connectDB();

  const [recentProjects, statusCounts] = await Promise.all([
    Project.find({ userId: user.id })
      .sort({ updatedAt: -1 })
      .limit(6)
      .select(
        "_id title topic status targetDurationSec aspectRatio language updatedAt"
      )
      .lean(),
    Project.aggregate<{ _id: string; count: number }>([
      { $match: { userId: new mongoose.Types.ObjectId(user.id) } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const counts = {
    draft: 0,
    processing: 0,
    completed: 0,
    failed: 0,
  };
  for (const row of statusCounts) {
    if (row._id in counts) {
      counts[row._id as keyof typeof counts] = row.count;
    }
  }
  const totalProjects =
    counts.draft + counts.processing + counts.completed + counts.failed;

  const stats = [
    { label: "Total Projects", value: totalProjects, icon: Film },
    { label: "Completed Reels", value: counts.completed, icon: CheckCircle2 },
    { label: "Processing", value: counts.processing, icon: Clock },
    { label: "Drafts", value: counts.draft, icon: FileEdit },
  ];

  return (
    <AppShell user={user}>
      <div className="space-y-8">
        {/* Hero Banner (Stitch Main Homepage Dashboard, no billing/analytics clutter) */}
        <Card className="border-primary/20 bg-gradient-to-br from-card via-card to-secondary/50">
          <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-primary">
                Creative AI Studio
              </span>
              <CardTitle className="text-2xl sm:text-3xl">
                Welcome back, {user.name || "Creator"}
              </CardTitle>
              <CardDescription className="max-w-xl">
                Turn any topic into a 9:16 Instagram Reel with AI storyboards,
                Indian English &amp; Telugu voiceovers, and Remotion motion.
              </CardDescription>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Link href="/projects?new=1">
                <Button size="lg" className="gap-2">
                  <Plus className="h-4 w-4" />
                  Create New Reel
                </Button>
              </Link>
            </div>
          </CardHeader>
        </Card>

        {/* Summary KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardDescription className="text-xs font-medium uppercase tracking-wider">
                    {stat.label}
                  </CardDescription>
                  <Icon className="h-4 w-4 text-primary" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stat.value}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Recent Projects */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                Recent Projects
              </h2>
              <p className="text-sm text-muted-foreground">
                Your latest video projects and drafts.
              </p>
            </div>
            <Link href="/projects">
              <Button variant="ghost" size="sm" className="gap-1.5">
                View All
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          {recentProjects.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Film className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold">No projects yet</h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Create your first 9:16 Instagram Reel project to get started.
                </p>
                <Link href="/projects?new=1" className="mt-4">
                  <Button className="gap-2">
                    <Plus className="h-4 w-4" />
                    Create First Project
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recentProjects.map((project) => (
                <Link
                  key={project._id.toString()}
                  href="/projects"
                  className="block"
                >
                  <Card className="h-full transition-colors hover:border-primary/40">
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
                      <CardTitle className="line-clamp-1 text-base">
                        {project.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <CardDescription className="line-clamp-2">
                        {project.topic}
                      </CardDescription>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Mic2 className="h-3.5 w-3.5" />
                        <span>{project.language}</span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
