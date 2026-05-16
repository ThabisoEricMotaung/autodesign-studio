'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Generator from '@/components/Generator';
import FlyerEditor from '@/components/FlyerEditor';
import type { FlyerTemplate } from '@/components/Generator';
import type { BrandKit } from '@/components/FlyerEditor';

interface GeneratedDesign {
  header: string;
  headline: string;
  details: string;
  cta: string;
  imagePrompt: string;
  sourcePrompt?: string;
  imageUrl?: string;
  generatedImage?: string;
  finalImageSrc?: string;
  imageError?: string;
  importedImageUrl?: string;
  supportImageUrl?: string;
}

const revokeBlobUrls = (design: GeneratedDesign | null) => {
  if (!design) return;
  const urls = new Set([
    design.imageUrl,
    design.generatedImage,
    design.finalImageSrc,
    design.supportImageUrl,
  ].filter((value): value is string => Boolean(value?.startsWith('blob:'))));

  urls.forEach((url) => URL.revokeObjectURL(url));
};

export default function Dashboard() {
  const router = useRouter();
  const [generatedDesign, setGeneratedDesign] = useState<GeneratedDesign | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<FlyerTemplate>('default');
  const [brandKit, setBrandKit] = useState<BrandKit>({
    businessName: '',
    primaryColor: '#0891b2',
    secondaryColor: '#06b6d4',
    accentColor: '#00d9ff',
    fontStyle: 'modern',
    logoUrl: '',
  });

  useEffect(() => {
    // Check if user is logged in
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    const email = localStorage.getItem('userEmail');

    if (!isLoggedIn) {
      router.push('/auth/signin');
    } else {
      setUserEmail(email || 'user@example.com');
      setIsLoading(false);
    }
  }, [router]);

  const handleGenerationComplete = (design: GeneratedDesign) => {
    setGeneratedDesign(design);
    setIsGenerating(false);
    setShowEditor(true);
  };

  const handleImportComplete = (design: GeneratedDesign) => {
    setGeneratedDesign(design);
    setIsGenerating(false);
    setShowEditor(true);
  };

  const handleGenerationStart = () => {
    revokeBlobUrls(generatedDesign);
    setGeneratedDesign(null);
    setShowEditor(false);
    setIsGenerating(true);
  };

  const handleGenerationEnd = () => {
    setIsGenerating(false);
  };

  const handleTemplateChange = (template: FlyerTemplate) => {
    setSelectedTemplate(template);
  };

  useEffect(() => () => {
    revokeBlobUrls(generatedDesign);
  }, [generatedDesign]);

  const handleSignOut = () => {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('userEmail');
    router.push('/');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
        <div className="rounded-3xl border border-white/10 bg-white/10 px-10 py-8 text-center shadow-[0_30px_80px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
          Loading your studio...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-white/10 bg-slate-950/70 shadow-[0_10px_40px_rgba(0,0,0,0.3)] backdrop-blur-3xl">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4 pr-16 sm:px-5 sm:pr-20 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:pr-44">
          <div className="min-w-0">
            <p className="text-sm uppercase tracking-[0.25em] text-cyan-300/80">AutoDesign Studio</p>
            <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">
              Premium AI Creative Workspace
            </h1>
          </div>
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end lg:flex-nowrap">
            <span className="min-w-0 max-w-full truncate rounded-2xl border border-white/10 bg-white/10 px-4 py-2 text-sm text-slate-200">
              Signed in as {userEmail}
            </span>
            <button
              onClick={handleSignOut}
              className="min-h-11 shrink-0 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_20px_50px_rgba(56,189,248,0.2)] transition hover:scale-[1.01]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1600px] px-3 py-4 sm:px-4 lg:px-5">
        <div className="space-y-5">
          <Generator
            onGenerationComplete={handleGenerationComplete}
            onImportComplete={handleImportComplete}
            onGenerationStart={handleGenerationStart}
            onGenerationEnd={handleGenerationEnd}
            selectedTemplate={selectedTemplate}
            onTemplateChange={handleTemplateChange}
            brandKit={brandKit}
          />

          {!generatedDesign && !showEditor && (
            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-8 text-center shadow-[0_30px_80px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
              <p className="text-xl font-semibold text-white">Ready to craft your first design?</p>
              <button
                onClick={() => setShowEditor(true)}
                className="mt-6 inline-flex rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-8 py-3 text-base font-semibold text-white shadow-[0_18px_50px_rgba(56,189,248,0.24)] transition hover:scale-[1.01]"
              >
                Start Designing Manually
              </button>
            </div>
          )}

          {(generatedDesign || showEditor) && (
            <div className="animate-fade-in rounded-2xl border border-white/10 bg-slate-950/70 p-4 shadow-[0_20px_55px_rgba(15,23,42,0.28)] backdrop-blur-3xl">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-xl font-semibold text-white">Flyer Editor</h2>
                <button
                  onClick={() => {
                    setGeneratedDesign(null);
                    setShowEditor(false);
                  }}
                  className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15"
                >
                  New Design
                </button>
              </div>
              <div className="mt-4">
                <FlyerEditor
                  initialData={generatedDesign ? {
                    header: generatedDesign.header,
                    headline: generatedDesign.headline,
                    details: generatedDesign.details,
                    cta: generatedDesign.cta,
                    imagePrompt: generatedDesign.imagePrompt,
                    sourcePrompt: generatedDesign.sourcePrompt,
                    imageUrl: generatedDesign.finalImageSrc || generatedDesign.imageUrl || generatedDesign.generatedImage,
                    generatedImage: generatedDesign.finalImageSrc || generatedDesign.generatedImage || generatedDesign.imageUrl,
                    finalImageSrc: generatedDesign.finalImageSrc || generatedDesign.imageUrl || generatedDesign.generatedImage,
                    importedImageUrl: generatedDesign.importedImageUrl,
                    supportImageUrl: generatedDesign.supportImageUrl,
                  } : undefined}
                  loading={isGenerating}
                  template={selectedTemplate}
                  brandKit={brandKit}
                  onBrandKitChange={setBrandKit}
                  onTemplateChange={setSelectedTemplate}
                />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
