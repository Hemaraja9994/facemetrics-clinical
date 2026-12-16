import type { Metadata, Viewport } from "next";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/source-sans-3/700.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/600.css";
import "./globals.css";
import AppShell from "@/components/AppShell";
import SwRegister from "@/components/SwRegister";

export const metadata: Metadata = {
  title: "FaceMetrics Clinical",
  description: "Standardized facial photodocumentation and anthropometric analysis for clinician interpretation.",
  applicationName: "FaceMetrics Clinical",
  appleWebApp: { capable: true, title: "FaceMetrics", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#07131c", colorScheme: "dark", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AppShell clinic={process.env.NEXT_PUBLIC_CLINIC_NAME || undefined}>{children}</AppShell>
        <SwRegister />
      </body>
    </html>
  );
}
