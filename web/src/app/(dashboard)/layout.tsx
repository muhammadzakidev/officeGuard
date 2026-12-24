import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { requireAdminPage } from "@/lib/auth";

async function AuthGate({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  return (
    <AppShell role={admin.role} email={admin.email}>
      {children}
    </AppShell>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#070b10]" />}>
      <AuthGate>{children}</AuthGate>
    </Suspense>
  );
}
