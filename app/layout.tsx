import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import ContrastManager from "@/components/ContrastManager";
import ThemeToggle from "@/components/ThemeToggle";
import UpScrollButton from "@/components/UpScrollButton";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AutoDesign Studio - Smart Design Creation",
  description: "Create stunning flyers, posters, and social media content with a modern luxury workspace for professional designs.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const themeInitScript = `
(() => {
  try {
    // Pre-hydration exception: keep the saved theme stable before client modules load.
    const stored = localStorage.getItem('autodesign-theme-mode');
    const mode = stored === 'light' || stored === 'dark' || stored === 'auto' ? stored : 'auto';
    const hour = new Date().getHours();
    const resolved = mode === 'auto' ? (hour >= 6 && hour < 18 ? 'light' : 'dark') : mode;
    document.documentElement.dataset.themeMode = mode;
    document.documentElement.dataset.theme = resolved;
  } catch {
    document.documentElement.dataset.themeMode = 'auto';
    document.documentElement.dataset.theme = 'dark';
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <Script id="autodesign-theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
      </head>
      <body className="app-chrome min-h-full flex flex-col" suppressHydrationWarning>
        <ContrastManager />
        <ThemeToggle />
        {children}
        <UpScrollButton />
      </body>
    </html>
  );
}
