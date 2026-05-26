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
    <div className="min-h-screen relative overflow-hidden cinematic-canvas text-white">
      <div className="pointer-events-none absolute -left-24 top-10 h-96 w-96 rounded-full bg-cyan-400/12 blur-[100px]" />
      <div className="pointer-events-none absolute right-0 top-32 h-80 w-80 rounded-full bg-violet-500/12 blur-[80px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-72 w-[50%] rounded-full bg-blue-500/08 blur-[100px]" />

      <main className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 sm:py-20 lg:py-24">
        <div className="cinematic-card w-full max-w-6xl rounded-[2rem] p-5 sm:p-8 lg:p-10">
          <div className="grid gap-6 sm:gap-10 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div className="space-y-8">
              <div className="inline-flex items-center rounded-full bg-cyan-400/[0.09] border border-cyan-400/20 px-4 py-2 text-sm font-medium text-cyan-200 backdrop-blur-xl">
                Premium AI Creative Platform
              </div>
              <div className="space-y-4">
                <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
                  AutoDesign Studio
                </h1>
                <p className="max-w-xl text-lg leading-8 text-slate-200/90">
                  Craft high-end flyers, posters, and social media visuals with a glassmorphism workspace optimized for AI-powered creative output.
                </p>
              </div>
              <div className="flex flex-col gap-4 sm:flex-row">
                <Link
                  href="/auth/signin"
                  className="inline-flex items-center justify-center rounded-full btn-primary-cinema px-8 py-3 text-base font-semibold text-white"
                >
                  Get Started
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.06] px-8 py-3 text-base font-semibold text-white transition hover:bg-white/[0.10] hover:border-white/[0.20]"
                >
                  View Dashboard
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:gap-5 sm:grid-cols-2">
              <div className="cinematic-card rounded-3xl p-4 sm:p-6">
                <p className="section-kicker mb-1">AI Design</p>
                <h2 className="mt-4 text-2xl font-semibold text-white">Instant prompt-based generation</h2>
                <p className="mt-3 text-sm leading-6 text-slate-300/80">
                  Generate unique creative layouts with a single prompt and preview your artwork instantly.
                </p>
              </div>
              <div className="cinematic-card rounded-3xl p-4 sm:p-6">
                <p className="section-kicker mb-1" style={{color: "rgba(167,139,250,0.65)"}}>Live Editor</p>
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
