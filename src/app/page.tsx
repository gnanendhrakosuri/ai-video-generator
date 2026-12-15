import Link from "next/link";
import { Sparkles, Film, Mic2, CalendarClock } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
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
    description: "Gemini-powered 9:16 scene breakdown and hooks for Reels.",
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

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold tracking-tight">
              Creative AI Studio
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Sign In
            </Link>
            <Link href="/register">
              <Button size="sm">Get Started</Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-medium text-primary">
              Milestone 1 • Next.js App Router Ready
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
          <Button size="lg" disabled>
            Create New Reel (Coming in #33)
          </Button>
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
