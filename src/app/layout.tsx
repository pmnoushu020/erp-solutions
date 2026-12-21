import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { WorkspaceProvider } from "@/components/WorkspaceProvider";
import { SyncProvider } from "@/components/SyncProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "ERP Solutions — SaaS CRM",
  description:
    "Multi-tenant SaaS CRM with bilingual RTL support, configurable currencies/languages, and offline synchronization.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <WorkspaceProvider>
          <SyncProvider>
            <LanguageProvider>
              <AuthProvider>
                <Suspense fallback={null}>
                  <AppShell>{children}</AppShell>
                </Suspense>
              </AuthProvider>
            </LanguageProvider>
          </SyncProvider>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
