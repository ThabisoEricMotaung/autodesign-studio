'use client';

import { useEffect, useRef, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { isAuthenticated } from '@/lib/auth';

export default function Home() {
  const router = useRouter();
  const orbitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Check if user is logged in
    void isAuthenticated().then((authenticated) => {
      if (authenticated) router.push('/dashboard');
    });
  }, [router]);

  const handleOrbitMove = (event: MouseEvent<HTMLDivElement>) => {
    const node = orbitRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty('--orbit-tilt-x', `${(-y * 8).toFixed(2)}deg`);
    node.style.setProperty('--orbit-tilt-y', `${(x * 10).toFixed(2)}deg`);
    node.style.setProperty('--orbit-glow-x', `${((x + 0.5) * 100).toFixed(1)}%`);
    node.style.setProperty('--orbit-glow-y', `${((y + 0.5) * 100).toFixed(1)}%`);
  };

  const resetOrbitTilt = () => {
    const node = orbitRef.current;
    if (!node) return;
    node.style.setProperty('--orbit-tilt-x', '0deg');
    node.style.setProperty('--orbit-tilt-y', '0deg');
    node.style.setProperty('--orbit-glow-x', '62%');
    node.style.setProperty('--orbit-glow-y', '34%');
  };

  return (
    <div className="min-h-screen relative overflow-hidden cinematic-canvas text-white">
      <div className="pointer-events-none absolute -left-24 top-10 h-96 w-96 rounded-full bg-cyan-400/12 blur-[100px]" />
      <div className="pointer-events-none absolute right-0 top-32 h-80 w-80 rounded-full bg-violet-500/12 blur-[80px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-72 w-[50%] rounded-full bg-blue-500/08 blur-[100px]" />

      <main className="relative z-10 flex min-h-screen items-center justify-center px-3 py-8 sm:px-6 sm:py-20 lg:py-24">
        <div className="cinematic-card landing-shell-card rounded-[1.4rem] p-4 sm:rounded-[2rem] sm:p-8 lg:p-10">
          <div className="landing-hero-grid">
            <div className="landing-hero-left space-y-8">
              <div className="inline-flex items-center rounded-full bg-cyan-400/[0.09] border border-cyan-400/20 px-4 py-2 text-sm font-medium text-cyan-200 backdrop-blur-xl">
                Premium Creative Platform
              </div>
              <div className="space-y-4">
                <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
                  AutoDesign Studio
                </h1>
                <p className="max-w-xl text-base leading-7 text-slate-200/90 sm:text-lg sm:leading-8">
                  Create premium flyers and social visuals.
                </p>
              </div>
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:gap-4">
                <Link
                  href="/auth/signin"
                  className="inline-flex min-h-12 items-center justify-center rounded-full btn-primary-cinema px-6 py-3 text-base font-semibold text-white sm:px-8"
                >
                  Get started
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.06] px-6 py-3 text-base font-semibold text-white transition hover:bg-white/[0.10] hover:border-white/[0.20] sm:px-8"
                >
                  View dashboard
                </Link>
              </div>
            </div>

            <div
              ref={orbitRef}
              className="landing-orbit-wrap landing-hero-right"
              onMouseMove={handleOrbitMove}
              onMouseLeave={resetOrbitTilt}
              aria-label="Animated creative studio preview"
            >
              <div className="landing-feature-grid">
                <div className="cinematic-card landing-feature-card rounded-3xl p-4 sm:p-6">
                  <p className="section-kicker mb-1">Smart Design</p>
                  <h2 className="mt-4 text-xl font-semibold text-white sm:text-2xl">Instant prompt-based generation</h2>
                  <p className="mt-3 text-sm leading-6 text-slate-300/80">
                    Generate clear layouts with one prompt.
                  </p>
                </div>

                <div className="landing-orbit-stage" aria-label="Smart design and live editor preview">
                  <div className="landing-orbit-scene">
                    <div className="landing-orbit-glow" />
                    <div className="landing-orbit-ring landing-orbit-ring-one" />
                    <div className="landing-orbit-ring landing-orbit-ring-two" />
                    <div className="landing-orbit-design-card">
                      <div className="landing-orbit-card-top">
                        <span />
                        <span />
                        <span />
                      </div>
                      <div className="landing-orbit-copy">
                        <p>Smart design</p>
                        <strong>Prompt to premium layout</strong>
                      </div>
                      <div className="landing-orbit-art">
                        <span />
                        <span />
                      </div>
                      <div className="landing-orbit-lines">
                        <i />
                        <i />
                        <i />
                      </div>
                    </div>
                    <div className="landing-orbit-live-panel">
                      <p>Live editor</p>
                      <strong>Move text, colors, image, export</strong>
                    </div>
                    <div className="landing-orbit-icon landing-orbit-icon-a">Aa</div>
                    <div className="landing-orbit-icon landing-orbit-icon-b">CTA</div>
                    <div className="landing-orbit-icon landing-orbit-icon-c">+</div>
                  </div>
                </div>

                <div className="cinematic-card landing-feature-card rounded-3xl p-4 sm:p-6">
                  <p className="section-kicker mb-1" style={{ color: "rgba(167,139,250,0.65)" }}>Live Editor</p>
                  <h2 className="mt-4 text-xl font-semibold text-white sm:text-2xl">Live editing panel</h2>
                  <p className="mt-3 text-sm leading-6 text-slate-300/80">
                    Tune text, images, colours, and exports.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
