import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "BrightMind Academy", template: "%s · BrightMind Academy" },
  description: "Learning portal for BrightMind Academy: classes, homework, worksheets, results and reports.",
  robots: { index: false, follow: false },
  applicationName: "BrightMind Academy",
  appleWebApp: { capable: true, title: "BrightMind", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#0b2e6f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans">
        {children}
        <Toaster position="top-center" richColors closeButton toastOptions={{ duration: 3500 }} />
      </body>
    </html>
  );
}
