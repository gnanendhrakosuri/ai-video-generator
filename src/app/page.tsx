import Link from "next/link";
import { Sparkles, Film, Mic2, CalendarClock } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { SiteHeader } from "@/components/site-header";
import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const modules = [
  {
    title: "AI Storyboard & Script",
    description: "Gemini-powered 9:16 scene breakdown and hooks for short-form videos.",
    icon: Sparkles,
  },
  {
    title: "Audio-First Voiceovers",
    description: "Indian English & Telugu narration with word-level subtitles.",
    icon: Mic2,
  },
  {
    title: "Remotion Composition",
    description: "1080×1920 30fps motion, transitions, and instant preview.",
    icon: Film,
  },
  {
    title: "Instagram-First Publishing",
    description: "Direct Reels publishing and Inngest-scheduled calendar.",
    icon: CalendarClock,
  },
];

export default async function HomePage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader
        href={user ? "/dashboard" : "/"}
        rightSlot={
          user ? (
            <>
              <Link href="/dashboard">
                <Button size="sm" variant="outline">
                  Dashboard
                </Button>
              </Link>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                Sign In
              </Link>
              <Link href="/register">
                <Button size="sm">Get Started</Button>
              </Link>
            </>
          )
        }
      />

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-medium text-primary">
              Creative AI Studio • AI Video Platform
            </span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              AI-Powered Video Creation Platform
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
              Foundation scaffolded with Next.js App Router, Tailwind CSS,
              shadcn/ui primitives, and Creative AI Studio light/dark theme
              tokens.
            </p>
          </div>
          <Link href="/projects?new=1">
            <Button size="lg">Create New Video</Button>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <CardHeader className="pb-3">
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <CardTitle className="text-base">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{item.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
