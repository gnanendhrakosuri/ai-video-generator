import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

interface SiteHeaderProps {
  href?: string;
  rightSlot?: React.ReactNode;
}

export function SiteHeader({ href = "/", rightSlot }: SiteHeaderProps) {
  return (
    <header className="border-b border-border bg-card/80 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href={href} className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold tracking-tight">
            Creative AI Studio
          </span>
        </Link>
        <div className="flex items-center gap-3">
          {rightSlot}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
