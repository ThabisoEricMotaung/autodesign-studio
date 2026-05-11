'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Check if user is logged in
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    if (isLoggedIn) {
      router.push('/dashboard');
    }
  }, [router]);

  return (
    <div className="min-h-screen relative overflow-hidden gradient-bg text-white">
      <div className="pointer-events-none absolute -left-16 top-16 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-40 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl" />

      <main className="relative z-10 flex min-h-screen items-center justify-center px-6 py-24">
        <div className="w-full max-w-6xl rounded-[2rem] border border-white/10 bg-white/10 p-10 shadow-[0_40px_120px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
          <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div className="space-y-8">
              <div className="inline-flex items-center rounded-full bg-cyan-400/15 px-4 py-2 text-sm font-medium text-cyan-100 ring-1 ring-cyan-300/20">
                Premium Liquid Glass SaaS UI
              </div>
              <div className="space-y-4">
                <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
                  AutoDesign Studio
                </h1>
                <p className="max-w-xl text-lg leading-8 text-slate-200/90">
                  Craft high-end flyers, posters, and social media visuals with a glassmorphism workspace optimized for AI-powered creative output.
                </p>
              </div>
              <div className="flex flex-col gap-4 sm:flex-row">
                <Link
                  href="/auth/signin"
                  className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-8 py-3 text-base font-semibold text-white shadow-[0_24px_60px_rgba(56,189,248,0.22)] transition hover:scale-[1.01]"
                >
                  Get Started
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/10 px-8 py-3 text-base font-semibold text-white transition hover:bg-white/15"
                >
                  View Dashboard
                </Link>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-6 shadow-[0_30px_60px_rgba(15,23,42,0.25)] backdrop-blur-3xl">
                <p className="text-sm uppercase tracking-[0.3em] text-cyan-300/80">AI Design</p>
                <h2 className="mt-4 text-2xl font-semibold text-white">Instant prompt-based generation</h2>
                <p className="mt-3 text-sm leading-6 text-slate-300/80">
                  Generate unique creative layouts with a single prompt and preview your artwork instantly.
                </p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-6 shadow-[0_30px_60px_rgba(15,23,42,0.25)] backdrop-blur-3xl">
                <p className="text-sm uppercase tracking-[0.3em] text-violet-300/80">Live Editor</p>
                <h2 className="mt-4 text-2xl font-semibold text-white">Floating glass editing panel</h2>
                <p className="mt-3 text-sm leading-6 text-slate-300/80">
                  Design with crisp glassmorphism controls, polished shadows, and premium color accents.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
