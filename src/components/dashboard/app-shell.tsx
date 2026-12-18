"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  Sparkles,
  CalendarClock,
  Share2,
  Settings,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  soon?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Projects", href: "/projects", icon: FolderKanban },
  { label: "AI Ideas", href: "/ideas", icon: Sparkles, soon: true },
  { label: "Calendar", href: "/calendar", icon: CalendarClock, soon: true },
  { label: "Accounts", href: "/accounts", icon: Share2, soon: true },
  { label: "Settings", href: "/settings", icon: Settings },
];

interface AppShellProps {
  user: {
    name: string;
    email: string;
    role: "user" | "admin";
  };
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold tracking-tight">
            Creative AI Studio
          </span>
        </div>

        <div className="p-4">
          <Link href="/projects?new=1">
            <Button className="w-full justify-start gap-2" size="default">
              <Plus className="h-4 w-4" />
              New Reel Project
            </Button>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            if (item.soon) {
              return (
                <div
                  key={item.href}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-muted-foreground/70"
                  title="Coming in next milestone"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium">
                    Soon
                  </span>
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4">
          <div className="truncate text-sm font-medium">{user.name || "Creator"}</div>
          <div className="truncate text-xs text-muted-foreground">{user.email}</div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold">Studio</span>
            </Link>
            <nav className="flex items-center gap-1">
              <Link
                href="/dashboard"
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-xs font-medium",
                  pathname === "/dashboard"
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground"
                )}
              >
                Dashboard
              </Link>
              <Link
                href="/projects"
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-xs font-medium",
                  pathname === "/projects"
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground"
                )}
              >
                Projects
              </Link>
              <Link
                href="/settings"
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-xs font-medium",
                  pathname === "/settings"
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground"
                )}
              >
                Settings
              </Link>
            </nav>
          </div>

          <div className="hidden text-sm text-muted-foreground lg:block">
            Instagram Reels (9:16 • 1080×1920)
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <LogoutButton />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
