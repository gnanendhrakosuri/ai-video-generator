import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getVerifiedDbUser } from "@/lib/auth";
import { SiteHeader } from "@/components/site-header";
import { LogoutButton } from "@/components/auth/logout-button";
import { SettingsForm } from "@/components/settings/settings-form";
import { Button } from "@/components/ui/button";

export default async function SettingsPage() {
  const user = await getVerifiedDbUser();
  if (!user) {
    redirect("/login?next=/settings");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader
        href="/dashboard"
        rightSlot={
          <>
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </Button>
            </Link>
            <LogoutButton />
          </>
        }
      />

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
          <p className="text-sm text-muted-foreground">
            Manage your profile details and password.
          </p>
        </div>

        <SettingsForm initialUser={user} />
      </main>
    </div>
  );
}
