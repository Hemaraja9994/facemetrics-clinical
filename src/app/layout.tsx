import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import SwRegister from "@/components/SwRegister";

export const metadata: Metadata = {
  title: "FaceMetrics Clinical",
  description: "Standardized facial photodocumentation and anthropometric analysis for clinician interpretation.",
  applicationName: "FaceMetrics Clinical",
  appleWebApp: { capable: true, title: "FaceMetrics", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#115e59", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <header className="border-b border-slate-200 bg-white">
          <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-3 text-sm">
            <Link href="/" className="mr-3 text-base font-bold text-teal-900">FaceMetrics <span className="font-normal text-slate-500">Clinical</span></Link>
            <Link href="/subjects" className="text-slate-700 hover:text-teal-800">Subjects</Link>
            <Link href="/reference" className="text-slate-700 hover:text-teal-800">Reference & protocol</Link>
            <Link href="/about" className="text-slate-700 hover:text-teal-800">About</Link>
            <span className="ml-auto flex gap-x-5">
              <Link href="/users" className="text-slate-700 hover:text-teal-800">Team</Link>
              <Link href="/account" className="text-slate-700 hover:text-teal-800">Account</Link>
            </span>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-500">
          Quantitative documentation for clinician interpretation. Not a diagnostic device. Millimetre values are shown only for calibrated images.
        </footer>
        <SwRegister />
      </body>
    </html>
  );
}
