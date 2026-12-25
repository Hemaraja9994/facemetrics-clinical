import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import SwRegister from "@/components/SwRegister";
import AppShell from "@/components/AppShell";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "FaceMetrics Clinical",
  description: "Standardized facial photodocumentation and anthropometric analysis for clinician interpretation.",
  applicationName: "FaceMetrics Clinical",
  appleWebApp: { capable: true, title: "FaceMetrics", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#5b30d9", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${poppins.className} h-full antialiased`}>
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
        <SwRegister />
      </body>
    </html>
  );
}
