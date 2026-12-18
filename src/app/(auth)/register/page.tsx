import * as React from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { SiteHeader } from "@/components/site-header";
import { Card, CardHeader } from "@/components/ui/card";

function AuthFormSkeleton() {
  return (
    <Card className="h-[27rem] w-full max-w-md animate-pulse border-border/80">
      <CardHeader />
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <React.Suspense fallback={<AuthFormSkeleton />}>
          <AuthForm mode="register" />
        </React.Suspense>
      </main>
    </div>
  );
}
