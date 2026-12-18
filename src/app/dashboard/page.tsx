import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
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

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader
        href="/dashboard"
        rightSlot={
          <>
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {user.email}
            </span>
            <Link href="/settings">
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4" />
                Settings
              </Button>
            </Link>
            <LogoutButton />
          </>
        }
      />

      <main className="mx-auto max-w-6xl px-6 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Welcome, {user.name || user.email}</CardTitle>
            <CardDescription>
              You are signed in as{" "}
              <span className="font-medium text-foreground">{user.role}</span>.
              The full Stitch Homepage Dashboard and My Projects views will be
              built here in features #33–#34.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Protected route verified via HTTP-only session cookie &amp; Next.js
            middleware.
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
