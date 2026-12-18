import { redirect } from "next/navigation";
import { getVerifiedDbUser } from "@/lib/auth";
import { AppShell } from "@/components/dashboard/app-shell";
import { SettingsForm } from "@/components/settings/settings-form";

export default async function SettingsPage() {
  const user = await getVerifiedDbUser();
  if (!user) {
    redirect("/login?next=/settings");
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
          <p className="text-sm text-muted-foreground">
            Manage your profile details and password.
          </p>
        </div>

        <SettingsForm initialUser={user} />
      </div>
    </AppShell>
  );
}
